import { memo } from 'react';
import type { ThemeId } from '../game/schema';

const crests = {
    wanderer: <><path d="M13 12h22v13c0 7-6 12-11 15-5-3-11-8-11-15Z"/><path d="m24 16 3 8 7 2-7 2-3 8-3-8-7-2 7-2Z" fill="currentColor" strokeWidth=".5"/></>,
    apprentice: <><path d="M24 38V13m0 19C8 30 10 20 10 20c11 0 14 7 14 12Zm0-5c16-2 14-12 14-12-11 0-14 7-14 12Z"/><path d="M24 12c-7 5 0 11 0 11s7-6 0-11Z" fill="currentColor"/></>,
    adept: <><path d="M12 12h24v16l-12 12-12-12Z"/><path d="m24 13 3 5-2 14h-2l-2-14Zm-8 13h16m-8 6v5"/><path d="M9 15v16l7 7m23-23v16l-7 7"/></>,
    master: <><circle cx="24" cy="25" r="13"/><path d="m24 10 14 24H10l14-24Zm0 30L10 16h28L24 40Z"/><circle cx="24" cy="25" r="3" fill="currentColor"/></>,
    ascendant: <><path d="m10 16 8 10 6-14 6 14 8-10-4 18H14ZM14 39h20"/><path d="m24 24 3 6-3 5-3-5Z" fill="currentColor"/></>,
    legend: <><circle cx="24" cy="24" r="11"/><path d="m24 9 3 12 12 3-12 3-3 12-3-12-12-3 12-3Z" fill="currentColor"/><path d="m12 13 5 5m19-5-5 5m-19 17 5-5m19 5-5-5"/></>,
};

export const Crest = memo(function Crest({ theme = 'wanderer', size = 44 }: { theme?: ThemeId; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
    <path d="M24 2 44 13v22L24 46 4 35V13Z" strokeOpacity=".6"/><path d="M24 6 41 15v18L24 42 7 33V15Z" strokeOpacity=".25"/>{crests[theme]}
  </svg>;
});

export const Avatar = memo(function Avatar({ avatar, theme = 'wanderer', name }: { avatar: 'sentinel' | 'scout' | 'sage'; theme?: ThemeId; name?: string }) {
  const palette = {
    sentinel: ['#84775c', '#302e26', '#191916'],
    scout: ['#909674', '#3e4937', '#181e19'],
    sage: ['#92839c', '#47374e', '#201722'],
  }[avatar];
  const asset = avatar === 'sentinel' ? <>
    <path d="M25 72 30 40 44 26l16-7 16 7 14 14 5 32-19-12-32 1Z" fill={palette[1]} stroke={palette[0]} strokeWidth="1.1"/>
    <path d="m37 52 8-14 15-10 15 10 8 14-6 21-17 12-17-12Z" fill="#1a1915"/>
    <path d="m43 49 17-9 17 9v8l-9 18-8 4-8-4-9-18Z" fill="#323027"/>
    <path d="m45 53 15 4 15-4-4 8-11 2-11-2Z" fill="#131411"/>
    <path d="m51 56 6 2m6 0 6-2" stroke="#d6ad64" strokeWidth="1.4"/>
    <path d="m52 67 8-2 8 2-8 8Z" fill="#22211c"/>
  </> : avatar === 'scout' ? <>
    <path d="m30 62 6-25 24-13 21 6 10 30-13-10-8 14-21 5Z" fill={palette[1]} stroke={palette[0]}/>
    <path d="m39 53 18-14 24 9-3 14-15 19-14-8Z" fill="#252820"/>
    <path d="m44 58 15 5 19-10-4 12-14 14-13-9Z" fill="#464d3c"/>
    <path d="m50 53 6 2m8-2 9-2" stroke="#c3ba83" strokeWidth="1.8"/>
    <path d="m57 35 8 6m4-9 8 8" stroke="#85896b"/>
  </> : <>
    <path d="m29 60 11-24 20-19 20 19 11 24-14-7-17-15-17 15Z" fill={palette[1]} stroke={palette[0]}/>
    <path d="m44 54 16-15 16 15-4 16-12 22-12-22Z" fill="#27212c"/>
    <path d="m49 58 7 1m8 0 7-1" stroke="#dbb6ad" strokeWidth="1.5"/>
    <path d="m48 70 12 8 12-8-12 22Z" fill="#695c6a"/>
    <path d="m60 25 4 7-4 7-4-7Z" fill="#b7a2bf"/>
  </>;
  return <span className={'portrait portrait-' + theme} aria-label={name} role={name ? 'img' : undefined} aria-hidden={name ? undefined : true}>
    <svg viewBox="0 0 120 130">
      <path d="M60 3 111 21v57c0 21-23 36-51 49C32 114 9 99 9 78V21Z" fill={palette[2]} stroke="currentColor" strokeWidth="2"/>
      <path d="M60 9 104 25v53c0 17-21 33-44 43-23-10-44-26-44-43V25Z" fill={palette[1]} fillOpacity=".45" stroke="currentColor" strokeOpacity=".4"/>
      <path d="M18 74 41 51l19 15 21-25 22 25v14c0 15-18 29-43 40-24-11-42-25-42-40Z" fill={palette[0]} opacity=".15"/>
      <path d="m20 92 9-18 19-12 24 2 20 12 8 16c-7 10-24 20-40 28-16-8-32-18-40-28Z" fill={palette[1]} stroke={palette[0]} strokeOpacity=".6"/>
      {asset}
      <path d="m27 89 18-9 15 8 16-8 17 10-25 9-8 17-10-18Z" fill={palette[2]}/>
      <path d="m47 86 13 6 13-6m-40 8 17 6 10 13 9-13 18-6" fill="none" stroke={palette[0]} strokeOpacity=".55"/>
      <path d="m60 88 5 5-5 5-5-5Z" fill="currentColor"/>
    </svg>
  </span>;
});

export const Landscape = memo(function Landscape() {
  return <svg className="landscape" viewBox="0 0 900 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="sky" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#352f22"/><stop offset="1" stopColor="#655137"/></linearGradient></defs>
    <path d="M0 0h900v270H0z" fill="url(#sky)"/>
    <circle cx="714" cy="82" r="44" fill="#c8a275" opacity=".23"/><circle cx="714" cy="82" r="54" fill="none" stroke="#c8a275" opacity=".11"/>
    <path d="M0 175 81 147l44 12 101-67 18 16 28-10 54 43 35-23 56 26 38-22 73 42 77-36 28 8 47-68 22 24 22-9 26 26 35 10 29 35 86-37v153H0Z" fill="#3a3427"/>
    <path d="m480 174 81-38 40 8 79-76 22 24 22-9 26 26-40-10-14 16-14-20-22 37-25 15-35 33Z" fill="#937657" opacity=".20"/>
    <path d="M0 220 102 168l73 26 125-9 69-36 66 34 47-10 97 33 66-37 61-1 62-32 49 12 39-28 44 14v136H0Z" fill="#282820"/>
    <path d="M0 238 147 216l65 10 132-25 83 13 74 14 64-22 47 8 84-32 40 1 52-5 112 36v56H0Z" fill="#1f211b"/>
    <path d="M775 179v-22h8v-16h7v-5h4v5h8v16h8v-9h4v-8h3v8h5v31m-34-25v4m8-4v4m11 8v6" fill="#24241b" stroke="#a07f52" strokeOpacity=".60"/>
    <path d="M697 184v-17m-7 17 7-18 7 18m-46 13v-16m-6 15 6-14 7 14m187 4v-19m-8 18 8-17 7 18m19-2v-15m-6 16 6-15 6 15m-263 20v-17m-6 15 6-14 7 14" fill="#171a15" stroke="#171a15" strokeWidth="1.2"/>
    <path d="m648 77 5-2 5 2m-33 4 3-2 4 2m143 12 3-2 3 2" stroke="#c6a67e" strokeOpacity=".38" fill="none"/>
    <path d="M0 249c212-51 279 8 428-12s248 2 350-20c65-14 96 5 122 1v52H0Z" fill="#181a16"/>
  </svg>;
});
