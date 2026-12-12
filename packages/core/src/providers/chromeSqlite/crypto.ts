import { createDecipheriv, createHash, pbkdf2Sync, timingSafeEqual } from "node:crypto";

const UTF8_DECODER = new TextDecoder("utf-8", { fatal: true });

export function getChromiumEncryptedValuePrefix(encryptedValue: Uint8Array): string | null {
	if (encryptedValue.length < 3) {
		return null;
	}
	const prefix = Buffer.from(encryptedValue).subarray(0, 3).toString("utf8");
	return /^v\d\d$/.test(prefix) ? prefix : null;
}

export function deriveAes128CbcKeyFromPassword(
	password: string,
	options: { iterations: number; salt?: string },
): Buffer {
	// Chromium derives the AES-128-CBC key from "Chrome Safe Storage" using PBKDF2
	// (16 bytes, sha1). Default salt is "saltysalt"; macOS v11 uses "pepper" for
	// non-default user data directories.
	return pbkdf2Sync(password, options.salt ?? "saltysalt", options.iterations, 16, "sha1");
}

export function decryptChromiumAes128CbcCookieValue(
	encryptedValue: Uint8Array,
	keyCandidates: readonly Buffer[],
	options: { stripHashPrefix: boolean; hostKey: string; treatUnknownPrefixAsPlaintext?: boolean },
): string | null {
	const buf = Buffer.from(encryptedValue);
	if (buf.length < 3) {
		return null;
	}

	// Chromium prefixes encrypted cookies with `v10`, `v11`, ... (three bytes).
	const prefix = getChromiumEncryptedValuePrefix(buf);

	if (!prefix) {
		// Some platforms (notably macOS) can store plaintext values in `encrypted_value`.
		// Callers decide whether unknown prefixes should be treated as plaintext.
		if (options.treatUnknownPrefixAsPlaintext === false) {
			return null;
		}
		return decodeCookieValueBytes(buf, options);
	}

	const ciphertext = buf.subarray(3);
	if (!ciphertext.length) {
		return options.stripHashPrefix ? null : "";
	}

	for (const key of keyCandidates) {
		// Try multiple candidates because Linux may fall back to empty passwords depending on keyring state.
		const decrypted = tryDecryptAes128Cbc(ciphertext, key);
		if (!decrypted) {
			continue;
		}
		const decoded = decodeCookieValueBytes(decrypted, options);
		if (decoded !== null) {
			return decoded;
		}
	}

	return null;
}

export function decryptChromiumAes256GcmCookieValue(
	encryptedValue: Uint8Array,
	key: Buffer,
	options: { stripHashPrefix: boolean; hostKey: string },
): string | null {
	const buf = Buffer.from(encryptedValue);
	if (buf.length < 3) {
		return null;
	}
	const prefix = getChromiumEncryptedValuePrefix(buf);
	if (!prefix) {
		return null;
	}

	// AES-256-GCM layout:
	// - 12-byte nonce
	// - ciphertext
	// - 16-byte authentication tag
	const payload = buf.subarray(3);
	if (payload.length < 12 + 16) {
		return null;
	}

	const nonce = payload.subarray(0, 12);
	const authenticationTag = payload.subarray(payload.length - 16);
	const ciphertext = payload.subarray(12, payload.length - 16);

	try {
		const decipher = createDecipheriv("aes-256-gcm", key, nonce);
		decipher.setAuthTag(authenticationTag);
		const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
		return decodeCookieValueBytes(plaintext, options);
	} catch {
		return null;
	}
}

function tryDecryptAes128Cbc(ciphertext: Buffer, key: Buffer): Buffer | null {
	try {
		// Chromium's legacy AES-128-CBC uses an IV of 16 spaces.
		const iv = Buffer.alloc(16, 0x20);
		const decipher = createDecipheriv("aes-128-cbc", key, iv);
		decipher.setAutoPadding(false);
		const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
		return removePkcs7Padding(plaintext);
	} catch {
		return null;
	}
}

function removePkcs7Padding(value: Buffer): Buffer {
	if (!value.length) {
		return value;
	}
	const padding = value[value.length - 1];
	if (!padding || padding > 16) {
		return value;
	}
	return value.subarray(0, value.length - padding);
}

function decodeCookieValueBytes(
	value: Buffer,
	options: { stripHashPrefix: boolean; hostKey: string },
): string | null {
	// Chromium schema 24 binds encrypted values to the exact stored host, including its leading dot.
	if (
		options.stripHashPrefix &&
		(value.length < 32 ||
			!timingSafeEqual(
				value.subarray(0, 32),
				createHash("sha256").update(options.hostKey).digest(),
			))
	) {
		return null;
	}
	const bytes = options.stripHashPrefix ? value.subarray(32) : value;
	try {
		return stripLeadingControlChars(UTF8_DECODER.decode(bytes));
	} catch {
		return null;
	}
}

function stripLeadingControlChars(value: string): string {
	let i = 0;
	while (i < value.length && value.charCodeAt(i) < 0x20) {
		i += 1;
	}
	return value.slice(i);
}
