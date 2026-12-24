
export async function withRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 3,
  delay = 1000,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error: unknown) {
      const err = error as {
        status?: number;
        code?: number;
        message?: string;
      };

      const retryable =
        [502, 503, 504].includes(Number(err?.status)) ||
        [502, 503, 504].includes(Number(err?.code)) ||
        /UNAVAILABLE|high demand/i.test(err?.message || "");

      if (!retryable || attempt >= maxAttempts) {
        throw error;
      }

      const waitTime =
        delay * Math.pow(2, attempt - 1);

      console.warn(
        `[AI RETRY] Attempt ${attempt} failed. ` +
        `Retrying in ${waitTime}ms.`,
      );

      await new Promise((resolve) =>
        setTimeout(resolve, waitTime),
      );
    }
  }
}
