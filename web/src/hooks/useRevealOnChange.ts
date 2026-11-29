import { useEffect, useRef } from 'react';
import { SINGLE_COLUMN_QUERY } from '../constants.ts';

// 한 줄 배치에서는 결과가 입력 패널 아래에 있어 화면 밖에 생긴다.
// 커밋 뒤에 스크롤하므로 위쪽 도구 호출 기록이 늘어난 다음 위치로 맞춰진다.
export const useRevealOnChange = <T extends HTMLElement>(key: string) => {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (key === 'idle' || !matchMedia(SINGLE_COLUMN_QUERY).matches) return;
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [key]);

  return ref;
};
