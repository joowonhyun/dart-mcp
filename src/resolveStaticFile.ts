const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
} as const;

// Vite 빌드가 만드는 파일 이름 모양. 슬래시와 ..이 들어갈 수 없다.
const ASSET_PATH = /^\/assets\/[\w-]+\.[a-z]+$/;

const isKnownExtension = (ext: string): ext is keyof typeof CONTENT_TYPES => Object.hasOwn(CONTENT_TYPES, ext);

export type StaticFile = { file: string; type: string };

// URL을 web/dist 안의 파일로 정한다. 모르는 경로와 확장자는 null.
export const resolveStaticFile = (url: string | undefined): StaticFile | null => {
  const path = url?.split('?')[0];
  if (path === '/') return { file: 'index.html', type: CONTENT_TYPES['.html'] };
  if (!path || !ASSET_PATH.test(path)) return null;
  const ext = path.slice(path.lastIndexOf('.'));
  return isKnownExtension(ext) ? { file: path.slice(1), type: CONTENT_TYPES[ext] } : null;
};
