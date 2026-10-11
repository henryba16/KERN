export class CfError extends Error {
    code: "HANDLE_NOT_FOUND" | "CF_UNREACHABLE" | "INVALID_RESPONSE";

    constructor(
        code: "HANDLE_NOT_FOUND" | "CF_UNREACHABLE" | "INVALID_RESPONSE",
        message: string
    ) {
        super(message);
        this.code = code;
    }
}

export type CfUser = {
    handle: string;
    rating: number | null;
    rank: string | null;
    organization: string | null;
};

// Public Codeforces API, no key needed. Fails closed on network trouble.
export async function getCfUser(handle: string): Promise<CfUser> {
    const clean = handle.trim();

    if (clean.length === 0) {
        throw new CfError("HANDLE_NOT_FOUND", "Empty Codeforces handle.");
    }

    let res: Response;

    try {
        res = await fetch(
            `https://codeforces.com/api/user.info?handles=${encodeURIComponent(clean)}`,
            { signal: AbortSignal.timeout(10000) }
        );
    } catch {
        throw new CfError("CF_UNREACHABLE", "Codeforces API is unreachable.");
    }

    if (!res.ok) {
        throw new CfError("CF_UNREACHABLE", `Codeforces API error: ${res.status}.`);
    }

    const body = await res.json();

    if (body.status !== "OK" || !Array.isArray(body.result) || body.result.length === 0) {
        const comment = typeof body.comment === "string" ? body.comment : "";

        if (/not found/i.test(comment)) {
            throw new CfError(
                "HANDLE_NOT_FOUND",
                `Codeforces handle "${clean}" not found.`
            );
        }

        throw new CfError("INVALID_RESPONSE", "Unexpected Codeforces response.");
    }

    const info = body.result[0];

    return {
        handle: info.handle,
        rating: typeof info.rating === "number" ? info.rating : null,
        rank: typeof info.rank === "string" ? info.rank : null,
        organization:
            typeof info.organization === "string" ? info.organization : null,
    };
}
