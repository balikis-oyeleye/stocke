import { forgotPasswordEmailTemplate } from "./forgot-password";
import { verificationEmailTemplate } from "./verification-email";

describe("authentication email templates", () => {
  it.each([
    ["verification", verificationEmailTemplate],
    ["password reset", forgotPasswordEmailTemplate],
  ])("escapes the recipient name in the %s email", (_name, template) => {
    const html = template('<img src=x onerror="alert(1)">&', "123456");

    expect(html).toContain(
      "Hi &lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;",
    );
    expect(html).not.toContain('<img src=x onerror="alert(1)">');
    expect(html).toContain("123456");
  });
});
