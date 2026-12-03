import { useCallback, useEffect, useRef, useState } from 'react';
import bgmUrl from '../assets/audio/first-noel-jazz.m4a?url';

/** 배경 음악 크기 (0~1). iOS Safari 는 볼륨 조절을 막아 두어 기기 볼륨을 따른다 */
const VOLUME = 0.4;
/** 사용자가 음악을 끈 적이 있으면 다음 방문에도 저절로 켜지 않는다 */
const PREF_KEY = 'xmas-bgm';

const readPref = () => {
  try {
    return window.localStorage.getItem(PREF_KEY);
  } catch {
    return null;
  }
};
const savePref = (v: 'on' | 'off') => {
  try {
    window.localStorage.setItem(PREF_KEY, v);
  } catch {
    // 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 기억하지 않는다
  }
};

/**
 * 배경 음악(The First Noel, 재즈 편곡). 브라우저는 사용자가 누르기 전에는 소리를 막으므로
 * "지도 둘러보기" 를 누를 때 autoStart 로 켜고, 상단 버튼(toggle)으로 켜고 끈다.
 * 파일은 처음 재생할 때 받는다.
 */
export function useBgm() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wantRef = useRef(false);
  const fadeRef = useRef(0);
  const [on, setOn] = useState(false);

  const audio = () => {
    if (!audioRef.current) {
      const a = new Audio(bgmUrl);
      a.loop = true;
      a.preload = 'none';
      a.volume = 0;
      audioRef.current = a;
    }
    return audioRef.current;
  };

  const fade = (a: HTMLAudioElement, to: number, ms: number, done?: () => void) => {
    cancelAnimationFrame(fadeRef.current);
    const from = a.volume;
    const t0 = performance.now();
    const step = (now: number) => {
      // 첫 프레임의 시각이 t0 보다 조금 이를 수 있어 0~1 로 묶는다
      const k = Math.max(0, Math.min(1, (now - t0) / ms));
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) fadeRef.current = requestAnimationFrame(step);
      else done?.();
    };
    fadeRef.current = requestAnimationFrame(step);
  };

  const play = useCallback(() => {
    const a = audio();
    wantRef.current = true;
    setOn(true);
    a.play().then(
      () => fade(a, VOLUME, 1500),
      () => {
        // 재생이 막혔으면(자동 재생 차단 등) 꺼진 상태로 되돌린다
        wantRef.current = false;
        setOn(false);
      },
    );
  }, []);

  const stop = useCallback(() => {
    const a = audioRef.current;
    wantRef.current = false;
    setOn(false);
    if (a) fade(a, 0, 400, () => a.pause());
  }, []);

  const toggle = useCallback(() => {
    if (wantRef.current) {
      stop();
      savePref('off');
    } else {
      play();
      savePref('on');
    }
  }, [play, stop]);

  /** 인트로의 "지도 둘러보기" 를 누를 때. 예전에 끈 적이 있으면 켜지 않는다 */
  const autoStart = useCallback(() => {
    if (readPref() !== 'off' && !wantRef.current) play();
  }, [play]);

  useEffect(() => {
    // 다른 탭으로 가면 멈추고, 돌아오면 이어서 튼다
    const onVisibility = () => {
      const a = audioRef.current;
      if (!a) return;
      if (document.hidden) a.pause();
      else if (wantRef.current) void a.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      cancelAnimationFrame(fadeRef.current);
      audioRef.current?.pause();
    };
  }, []);

  return { on, toggle, autoStart };
}
