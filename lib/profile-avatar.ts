export const AVATAR_OPTIONS = [
  { id: 'leaf', label: 'Folha', color: 'green' },
  { id: 'sun', label: 'Sol', color: 'orange' },
  { id: 'moon', label: 'Lua', color: 'blue' },
  { id: 'heart', label: 'Coração', color: 'pink' },
  { id: 'book', label: 'Livro', color: 'teal' },
  { id: 'sparkles', label: 'Estrelas', color: 'purple' },
] as const;

type AvatarPreset = (typeof AVATAR_OPTIONS)[number]['id'];
export type ProfileAvatar = { kind: 'preset'; id: AvatarPreset } | { kind: 'photo'; data: string };

export const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';
const PHOTO_SIZE = 256;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_THUMBNAIL_LENGTH = 87384;

export async function prepareProfilePhoto(file: File) {
  if (!PHOTO_TYPES.split(',').includes(file.type)) {
    throw new Error('Escolha uma imagem JPG, PNG ou WebP.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Escolha uma imagem de até 10 MB.');
  }

  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode();

    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const x = (image.naturalWidth - side) / 2;
    const y = (image.naturalHeight - side) / 2;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PHOTO_SIZE;
    const context = canvas.getContext('2d');
    if (!context || !side) throw new Error();
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
    context.drawImage(image, x, y, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);

    const data = canvas.toDataURL('image/jpeg', .85).split(',')[1];
    if (!data?.startsWith('/9j/') || data.length > MAX_THUMBNAIL_LENGTH) throw new Error();
    return data;
  } catch {
    throw new Error('Não foi possível preparar esta imagem. Escolha outra foto.');
  } finally {
    URL.revokeObjectURL(source);
  }
}
