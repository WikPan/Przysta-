import { useEffect, useState, type ImgHTMLAttributes } from 'react';
const privateImage = /^\/assets\/(maps|portraits)\/[a-f0-9]{64}\.png$/;

export function fetchMedia(path: string) {
  if (!privateImage.test(path)) throw Error('Nieprawidłowy obraz stołu.');
  const credential = sessionStorage.getItem('przystan:credential');
  if (!credential) throw Error('Brak sesji.');
  return fetch(path, {
    headers: { Authorization: 'Bearer ' + credential },
    mode: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
  });
}
async function source(path: string) {
  if (!privateImage.test(path)) return path;
  const response = await fetchMedia(path);
  if (!response.ok) throw Error('Obraz nie jest dostępny.');
  return URL.createObjectURL(await response.blob());
}
export async function decodeMedia(image: HTMLImageElement, path: string) {
  const src = await source(path);
  try {
    image.src = src;
    await image.decode();
  } finally {
    if (privateImage.test(path)) URL.revokeObjectURL(src);
  }
}
export function useMedia(path: string, token?: string) {
  const [ready, setReady] = useState<{ path: string; src: string }>();
  useEffect(() => {
    if (!token && !privateImage.test(path)) return;
    let closed = false,
      url = '';
    const load = token ? window.przystanDesktop!.tokenData(token) : source(path);
    void load
      .then((src) => {
        if (!token) url = src;
        if (closed) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        setReady({ path, src });
      })
      .catch(() => {});
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [path, token]);
  return !token && !privateImage.test(path) ? path : ready?.path === path ? ready.src : undefined;
}
export function Media({
  src,
  token,
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & { src: string; token?: string }) {
  const url = useMedia(src, token);
  return <img {...props} src={url} />;
}
