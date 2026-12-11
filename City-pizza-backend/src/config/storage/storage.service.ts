import {
  Injectable,
  InternalServerErrorException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

type CloudConfig = {
  baseUrl: string;
  serviceKey: string;
  publicBucket: string;
  privateBucket: string;
};

@Injectable()
export class StorageService implements OnModuleInit {
  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    const url = this.config.get<string>('SUPABASE_URL');
    const key = this.supabaseKey();
    if (Boolean(url) !== Boolean(key))
      throw new Error(
        'Configura SUPABASE_URL y una clave secreta de Supabase juntos.',
      );
    if (this.config.get<string>('NODE_ENV') === 'production' && !url)
      throw new Error(
        'El despliegue requiere almacenamiento persistente de Supabase.',
      );
  }

  private cloudConfig(): CloudConfig | null {
    const baseUrl = this.config.get<string>('SUPABASE_URL')?.replace(/\/$/, '');
    const serviceKey = this.supabaseKey();
    if (!baseUrl || !serviceKey) return null;
    return {
      baseUrl,
      serviceKey,
      publicBucket:
        this.config.get<string>('SUPABASE_PUBLIC_BUCKET') || 'citypizza-public',
      privateBucket:
        this.config.get<string>('SUPABASE_PRIVATE_BUCKET') ||
        'citypizza-private',
    };
  }

  private supabaseKey() {
    return (
      this.config.get<string>('SUPABASE_SECRET_KEY') ||
      this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY')
    );
  }

  private safePath(path: string) {
    const segments = path.split('/');
    if (
      !path ||
      segments.some(
        (part) =>
          !part || part === '.' || part === '..' || !/^[\w.-]+$/.test(part),
      )
    )
      throw new Error('Ruta de archivo inválida.');
    return segments.map(encodeURIComponent).join('/');
  }

  private async cloudRequest(
    cfg: CloudConfig,
    bucket: string,
    path: string,
    method: 'POST' | 'GET' | 'DELETE',
    bytes?: Buffer,
    contentType?: string,
  ) {
    const endpoint = `${cfg.baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${this.safePath(path)}`;
    const response = await fetch(endpoint, {
      method,
      headers: {
        apikey: cfg.serviceKey,
        ...(!cfg.serviceKey.startsWith('sb_secret_')
          ? { Authorization: `Bearer ${cfg.serviceKey}` }
          : {}),
        ...(bytes
          ? {
              'Content-Type': contentType || 'application/octet-stream',
              'x-upsert': 'true',
            }
          : {}),
        ...(method === 'DELETE' ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(bytes ? { body: new Uint8Array(bytes) } : {}),
      ...(method === 'DELETE'
        ? { body: JSON.stringify({ prefixes: [path] }) }
        : {}),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new ServiceUnavailableException(
        `Supabase Storage respondió ${response.status}${detail ? `: ${detail.slice(0, 180)}` : ''}`,
      );
    }
    return response;
  }

  async subirImagenPublica(path: string, bytes: Buffer, contentType: string) {
    const cfg = this.cloudConfig();
    if (!cfg) {
      const local = join(
        process.cwd(),
        'uploads',
        'productos',
        ...path.split('/'),
      );
      await mkdir(join(local, '..'), { recursive: true });
      await writeFile(local, bytes);
      return `/uploads/productos/${path}`;
    }
    await this.cloudRequest(
      cfg,
      cfg.publicBucket,
      path,
      'POST',
      bytes,
      contentType,
    );
    return `${cfg.baseUrl}/storage/v1/object/public/${encodeURIComponent(cfg.publicBucket)}/${this.safePath(path)}`;
  }

  async eliminarImagenPublica(reference?: string | null) {
    if (!reference) return;
    if (reference.startsWith('/uploads/productos/')) {
      const relative = reference.slice('/uploads/productos/'.length);
      try {
        const safe = this.safePath(relative).split('/').map(decodeURIComponent);
        await unlink(
          join(process.cwd(), 'uploads', 'productos', ...safe),
        ).catch(() => undefined);
      } catch {
        // Ignore malformed or external references during best-effort cleanup.
      }
      return;
    }
    const cfg = this.cloudConfig();
    if (!cfg) return;
    const publicPrefix = `/storage/v1/object/public/${encodeURIComponent(cfg.publicBucket)}/`;
    let path: string;
    try {
      const url = new URL(reference);
      if (!url.pathname.startsWith(publicPrefix)) return;
      path = decodeURIComponent(url.pathname.slice(publicPrefix.length));
    } catch {
      return;
    }
    await this.cloudRequest(cfg, cfg.publicBucket, path, 'DELETE').catch(
      () => undefined,
    );
  }

  async guardarComprobante(path: string, bytes: Buffer, contentType: string) {
    const cfg = this.cloudConfig();
    if (!cfg) {
      const local = join(
        process.cwd(),
        'uploads-private',
        'comprobantes',
        basename(path),
      );
      await mkdir(join(local, '..'), { recursive: true });
      await writeFile(local, bytes, { flag: 'wx' });
      return basename(path);
    }
    await this.cloudRequest(
      cfg,
      cfg.privateBucket,
      path,
      'POST',
      bytes,
      contentType,
    );
    return `sb:${path}`;
  }

  async leerComprobante(reference: string) {
    const cfg = this.cloudConfig();
    if (reference.startsWith('sb:')) {
      if (!cfg)
        throw new InternalServerErrorException(
          'No se configuró el almacenamiento de comprobantes.',
        );
      const path = reference.slice(3);
      const response = await this.cloudRequest(
        cfg,
        cfg.privateBucket,
        path,
        'GET',
      );
      return Buffer.from(await response.arrayBuffer());
    }
    const path = reference.startsWith('/uploads/comprobantes/')
      ? join(process.cwd(), 'uploads', 'comprobantes', basename(reference))
      : join(
          process.cwd(),
          'uploads-private',
          'comprobantes',
          basename(reference),
        );
    return readFile(path);
  }

  async eliminarComprobante(reference?: string | null) {
    if (!reference) return;
    if (reference.startsWith('sb:')) {
      const cfg = this.cloudConfig();
      if (!cfg) return;
      await this.cloudRequest(
        cfg,
        cfg.privateBucket,
        reference.slice(3),
        'DELETE',
      ).catch(() => undefined);
      return;
    }
    const path = reference.startsWith('/uploads/comprobantes/')
      ? join(process.cwd(), 'uploads', 'comprobantes', basename(reference))
      : join(
          process.cwd(),
          'uploads-private',
          'comprobantes',
          basename(reference),
        );
    await unlink(path).catch(() => undefined);
  }
}
