import os from "node:os";

// Some sandboxed Windows environments do not provide a passwd database.
const originalUserInfo = os.userInfo.bind(os);
os.userInfo = () => {
  try {
    return originalUserInfo();
  } catch {
    return {
      uid: -1,
      gid: -1,
      username: process.env.USERNAME || "codex",
      homedir: process.env.USERPROFILE || process.cwd(),
      shell: process.env.ComSpec || "powershell.exe",
    };
  }
};
