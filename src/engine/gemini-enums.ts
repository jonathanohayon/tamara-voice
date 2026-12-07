// The three Gemini Live enums the engine maps use, as plain string constants.
// The worker imports them from @google/genai, whose enums are string-valued:
// the values below are those enums' members, byte for byte (the golden
// fixture captures them from @google/genai and a test compares). This keeps
// the module free of the Gemini SDK. A consumer that passes these values to
// the SDK's typed options may need a cast to the SDK's enum type.

export const StartSensitivity = {
  START_SENSITIVITY_UNSPECIFIED: 'START_SENSITIVITY_UNSPECIFIED',
  START_SENSITIVITY_HIGH: 'START_SENSITIVITY_HIGH',
  START_SENSITIVITY_LOW: 'START_SENSITIVITY_LOW',
} as const;
export type StartSensitivity = (typeof StartSensitivity)[keyof typeof StartSensitivity];

export const EndSensitivity = {
  END_SENSITIVITY_UNSPECIFIED: 'END_SENSITIVITY_UNSPECIFIED',
  END_SENSITIVITY_HIGH: 'END_SENSITIVITY_HIGH',
  END_SENSITIVITY_LOW: 'END_SENSITIVITY_LOW',
} as const;
export type EndSensitivity = (typeof EndSensitivity)[keyof typeof EndSensitivity];

export const ActivityHandling = {
  ACTIVITY_HANDLING_UNSPECIFIED: 'ACTIVITY_HANDLING_UNSPECIFIED',
  START_OF_ACTIVITY_INTERRUPTS: 'START_OF_ACTIVITY_INTERRUPTS',
  NO_INTERRUPTION: 'NO_INTERRUPTION',
} as const;
export type ActivityHandling = (typeof ActivityHandling)[keyof typeof ActivityHandling];
