/** The umpire lets this many close calls through for one player in one match or race. After that, a close miss is a miss. */
export const MOST_APPROVED = 2;

/** Counts the close calls the umpire has let through. Make a new one for each match. */
export class Umpire {
  private approved = 0;

  /** No more close calls will be let through, so there is no need to ask. */
  get isDone() {
    return this.approved >= MOST_APPROVED;
  }

  /** Asks about one rep. Null means the limit was reached, also if that happened while waiting for the answer. */
  async rule<Verdict extends { clean: boolean }>(ask: () => Promise<Verdict>): Promise<Verdict | null> {
    if (this.isDone) return null;
    const verdict = await ask();
    if (!verdict.clean) return verdict;
    if (this.isDone) return null;
    this.approved += 1;
    return verdict;
  }
}
