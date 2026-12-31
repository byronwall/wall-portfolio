export type Smooth = { shape: string; angle: number; bend: number; grain: number; phase: number; stops: [string, number][] };
export function smoothGradient(data: Uint8ClampedArray, w: number, h: number, g: Smooth): void;
