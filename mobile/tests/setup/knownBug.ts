/**
 * Test mô tả HÀNH VI ĐÚNG của một lỗi đã biết trong source (Jest không có `it.fails` như Vitest).
 *
 * - Kỳ vọng assertion FAIL cho tới khi code được sửa ⇒ test PASS (lỗi vẫn còn).
 * - Sau khi sửa code, test sẽ FAIL với thông báo "đã được sửa" ⇒ đổi `itKnownBug` thành `it`.
 * - Chỉ chấp nhận lỗi do ASSERTION. Nếu test hỏng vì lý do khác (exception, mock sai, v.v.)
 *   thì lỗi đó được ném ra ⇒ tránh "pass giả" vì test viết sai.
 */
export const itKnownBug = (name: string, fn: () => Promise<void> | void) =>
  it(name, async () => {
    let assertionFailed = false;
    try {
      await fn();
    } catch (error: any) {
      // Assertion của `expect` (kể cả `.rejects/.resolves`, `waitFor` bọc expect) ⇒ lỗi vẫn còn.
      const isAssertion =
        !!error?.matcherResult || error?.name === "JestAssertionError" || /^expect\(/m.test(String(error?.message));
      if (!isAssertion) throw error; // không phải assertion ⇒ test viết sai, báo lỗi thật
      assertionFailed = true;
    }
    if (!assertionFailed) {
      throw new Error("Lỗi này đã được sửa ⇒ đổi itKnownBug thành it để thành test hồi quy");
    }
  });
