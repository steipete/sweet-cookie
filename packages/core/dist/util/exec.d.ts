type CommandResult = {
    code: number;
    stdout: string;
    stderr: string;
};
export declare function execCapture(file: string, args: string[], options?: {
    timeoutMs?: number;
}): Promise<CommandResult>;
export {};
//# sourceMappingURL=exec.d.ts.map