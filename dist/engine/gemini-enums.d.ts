export declare const StartSensitivity: {
    readonly START_SENSITIVITY_UNSPECIFIED: "START_SENSITIVITY_UNSPECIFIED";
    readonly START_SENSITIVITY_HIGH: "START_SENSITIVITY_HIGH";
    readonly START_SENSITIVITY_LOW: "START_SENSITIVITY_LOW";
};
export type StartSensitivity = (typeof StartSensitivity)[keyof typeof StartSensitivity];
export declare const EndSensitivity: {
    readonly END_SENSITIVITY_UNSPECIFIED: "END_SENSITIVITY_UNSPECIFIED";
    readonly END_SENSITIVITY_HIGH: "END_SENSITIVITY_HIGH";
    readonly END_SENSITIVITY_LOW: "END_SENSITIVITY_LOW";
};
export type EndSensitivity = (typeof EndSensitivity)[keyof typeof EndSensitivity];
export declare const ActivityHandling: {
    readonly ACTIVITY_HANDLING_UNSPECIFIED: "ACTIVITY_HANDLING_UNSPECIFIED";
    readonly START_OF_ACTIVITY_INTERRUPTS: "START_OF_ACTIVITY_INTERRUPTS";
    readonly NO_INTERRUPTION: "NO_INTERRUPTION";
};
export type ActivityHandling = (typeof ActivityHandling)[keyof typeof ActivityHandling];
