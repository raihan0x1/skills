// OpenCode 2.x plugin: runs the same three guards in-process. OpenCode plugins cannot ask for confirmation, but
// an error thrown from execute.before stops the tool call. Guard defects fail open, like the other hooks.
import { checkDeleteOutsideEvent } from './guard-delete-outside.mjs';
import { checkProtectedPushEvent } from './guard-protected-push.mjs';
import { checkSecretsEvent } from './guard-secrets.mjs';
import { denyInsteadOfAsk } from './lib.mjs';

export function checkOpenCodeTool(tool, input, directory, env = process.env) {
  if (!input || typeof input !== 'object') return null;
  if (/^(shell|bash)$/i.test(tool)) {
    // workdir is chosen by the model, so it must count as a `cd` and never as the trusted workspace.
    const command = input.workdir ? `cd "${input.workdir}" && ${input.command || ''}` : String(input.command || '');
    const ev = { toolName: 'Bash', command, filePath: '', cwd: directory };
    const secret = checkSecretsEvent(ev);
    if (secret) return secret;
    const deletion = checkDeleteOutsideEvent(ev, env);
    if (deletion) return deletion.action === 'deny' ? deletion.reason : denyInsteadOfAsk(deletion.reason);
    const push = checkProtectedPushEvent(ev, env);
    return push ? denyInsteadOfAsk(push) : null;
  }
  if (input.patchText) return checkSecretsEvent({ toolName: 'apply_patch', command: String(input.patchText), filePath: '', cwd: directory });
  return checkSecretsEvent({ toolName: 'Read', command: '', filePath: String(input.path || input.filePath || ''), cwd: directory });
}

export default {
  id: 'hanster-guards',
  async setup(ctx) {
    const directory = ctx.location?.directory || process.cwd();
    await ctx.tool.hook('execute.before', (event) => {
      let reason = null;
      try {
        reason = checkOpenCodeTool(String(event?.tool || ''), event?.input, directory);
      } catch {}
      if (reason) throw new Error(reason);
    });
  },
};
