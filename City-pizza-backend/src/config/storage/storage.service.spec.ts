import type { ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service';

describe('StorageService en Supabase', () => {
  const values: Record<string, string> = {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'server-secret',
  };
  let storage: StorageService;
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    const config = {
      get: (key: string) => values[key],
    } as unknown as ConfigService;
    storage = new StorageService(config);
    storage.onModuleInit();
    fetchMock = jest.spyOn(global, 'fetch');
  });

  afterEach(() => fetchMock.mockRestore());

  it('sube imágenes al bucket público y devuelve una URL de lectura pública', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    const url = await storage.subirImagenPublica(
      'catalogo/pizza.png',
      Buffer.from('image'),
      'image/png',
    );

    expect(url).toBe(
      'https://example.supabase.co/storage/v1/object/public/citypizza-public/catalogo/pizza.png',
    );
    expect(fetchMock).toHaveBeenCalledWith(
      'https://example.supabase.co/storage/v1/object/citypizza-public/catalogo/pizza.png',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          apikey: 'server-secret',
          Authorization: 'Bearer server-secret',
          'Content-Type': 'image/png',
          'x-upsert': 'true',
        }),
      }),
    );
  });

  it('guarda comprobantes en el bucket privado y solo los lee con la API del servidor', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(
        new Response(new Uint8Array([1, 2, 3]), { status: 200 }),
      );

    const reference = await storage.guardarComprobante(
      'comprobantes/id.png',
      Buffer.from([1, 2, 3]),
      'image/png',
    );
    const bytes = await storage.leerComprobante(reference);

    expect(reference).toBe('sb:comprobantes/id.png');
    expect(bytes).toEqual(Buffer.from([1, 2, 3]));
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://example.supabase.co/storage/v1/object/citypizza-private/comprobantes/id.png',
    );
    expect(fetchMock.mock.calls[1][0]).toBe(
      'https://example.supabase.co/storage/v1/object/citypizza-private/comprobantes/id.png',
    );
    expect(String(fetchMock.mock.calls[1][0])).not.toContain('/public/');
  });

  it('rechaza un despliegue con configuración de almacenamiento incompleta', () => {
    const config = {
      get: (key: string) =>
        key === 'SUPABASE_URL' ? values.SUPABASE_URL : undefined,
    } as unknown as ConfigService;
    expect(() => new StorageService(config).onModuleInit()).toThrow(
      'Configura SUPABASE_URL y una clave secreta de Supabase juntos.',
    );
  });

  it('usa las claves secretas actuales de Supabase solo como apikey', async () => {
    const config = {
      get: (key: string) =>
        key === 'SUPABASE_URL'
          ? values.SUPABASE_URL
          : key === 'SUPABASE_SECRET_KEY'
            ? 'sb_secret_private'
            : undefined,
    } as unknown as ConfigService;
    const current = new StorageService(config);
    current.onModuleInit();
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

    await current.subirImagenPublica(
      'catalogo/pizza.png',
      Buffer.from('image'),
      'image/png',
    );

    expect(fetchMock.mock.calls[0][1]?.headers).toEqual(
      expect.objectContaining({ apikey: 'sb_secret_private' }),
    );
    expect(fetchMock.mock.calls[0][1]?.headers).not.toHaveProperty(
      'Authorization',
    );
  });
});
