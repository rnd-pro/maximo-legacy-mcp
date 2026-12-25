/** An expected failure with a message that is safe to show to an agent. */
export class MaximoError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {boolean} [mayHaveRun] Whether Maximo could have run the request in spite of the failure.
   */
  constructor(code, message, mayHaveRun = false) {
    super(message);
    this.code = code;
    this.mayHaveRun = mayHaveRun;
  }
}
