// Shared with existing Host review arbitration; a package cannot resolve this request.
let active = false
export const continuingReviewPending = () => active
export const setContinuingReviewPending = (value: boolean) => { active = value }
