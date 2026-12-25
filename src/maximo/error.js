/** An expected failure with a message that is safe to show to an agent. */
export class MaximoError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
