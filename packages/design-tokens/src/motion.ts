export const motion = {
  durationFast: 120,
  durationNormal: 200,
  durationSlow: 320,
  easingStandard: 'cubic-bezier(0.2, 0, 0, 1)',
  easingEmphasized: 'cubic-bezier(0.2, 0, 0, 1)',
} as const;

export const zIndex = {
  mapControls: 20,
  navbar: 40,
  intro: 30,
  panel: 50,
  popover: 60,
  modal: 70,
  toast: 80,
} as const;
