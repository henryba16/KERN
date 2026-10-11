// Minimal Codeforces API shapes (only what Phase 3 needs).
export interface CFUser {
    handle: string;
    firstName?: string;
    lastName?: string;
    organization?: string;
    rating?: number;
    maxRating?: number;
    rank?: string;
    maxRank?: string;
    avatar?: string;
}

interface CFInfoSuccess {
    status: "OK";
    result: CFUser[];
}

interface CFInfoFailure {
    status: "FAILED";
    comment?: string;
}

export type CFInfoResponse = CFInfoSuccess | CFInfoFailure;

export interface CFRatingChange {
    contestId: number;
    contestName: string;
    handle: string;
    rank: number;
    ratingUpdateTimeSeconds: number;
    oldRating: number;
    newRating: number;
}

interface CFRatingSuccess {
    status: "OK";
    result: CFRatingChange[];
}

interface CFRatingFailure {
    status: "FAILED";
    comment?: string;
}

export type CFRatingResponse = CFRatingSuccess | CFRatingFailure;

export interface CFProblemRef {
    contestId: number;
    index: string;
    name: string;
}

export interface CFSubmission {
    id: number;
    contestId: number;
    creationTimeSeconds: number;
    verdict?: string;
    problem: CFProblemRef;
}

interface CFStatusSuccess {
    status: "OK";
    result: CFSubmission[];
}

interface CFStatusFailure {
    status: "FAILED";
    comment?: string;
}

export type CFStatusResponse = CFStatusSuccess | CFStatusFailure;

export interface CFContest {
    id: number;
    name: string;
    type: string;
    phase: string;
    startTimeSeconds: number;
    durationSeconds: number;
}

interface CFContestSuccess {
    status: "OK";
    result: CFContest[];
}

interface CFContestFailure {
    status: "FAILED";
    comment?: string;
}

export type CFContestResponse = CFContestSuccess | CFContestFailure;
