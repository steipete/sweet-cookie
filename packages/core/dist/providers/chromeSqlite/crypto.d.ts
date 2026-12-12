export declare function getChromiumEncryptedValuePrefix(encryptedValue: Uint8Array): string | null;
export declare function deriveAes128CbcKeyFromPassword(password: string, options: {
    iterations: number;
    salt?: string;
}): Buffer;
export declare function decryptChromiumAes128CbcCookieValue(encryptedValue: Uint8Array, keyCandidates: readonly Buffer[], options: {
    stripHashPrefix: boolean;
    hostKey: string;
    treatUnknownPrefixAsPlaintext?: boolean;
}): string | null;
export declare function decryptChromiumAes256GcmCookieValue(encryptedValue: Uint8Array, key: Buffer, options: {
    stripHashPrefix: boolean;
    hostKey: string;
}): string | null;
//# sourceMappingURL=crypto.d.ts.map