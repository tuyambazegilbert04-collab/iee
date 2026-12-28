/** Length the database accepts for every recorded reason in attendance. */
export const REASON = [10, 500] as const
export const reasonProblem = (value: string) => { const length = [...value.trim()].length; return length < REASON[0] || length > REASON[1] ? 'Give a reason of 10 to 500 characters.' : null }
