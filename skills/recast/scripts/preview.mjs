// Run from the project root. Only open the local revision selected by the agent.
import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export function previewUrl(file) {
  const root = resolve('.recast', 'mockups');
  const path = realpathSync(file);
  if (realpathSync(root) !== root || !path.startsWith(root + sep) || !/\.html$/i.test(path)) {
    throw new Error('Choose a local HTML file inside .recast/mockups/');
  }
  const stat = statSync(path);
  if (!stat.isFile() || !stat.size) throw new Error('Expected a nonempty HTML file');
  return pathToFileURL(path).href;
}

export function browserCommand(url, platform, env) {
  if (env.SSH_CONNECTION || env.SSH_TTY || env.CI) return null;
  if (platform === 'darwin') return ['open', url];
  if (platform === 'win32') return ['rundll32.exe', 'url.dll,FileProtocolHandler', url];
  if (env.DISPLAY || env.WAYLAND_DISPLAY) return ['xdg-open', url];
  return null;
}

function main(args) {
  const [file, mode, ...extra] = args;
  if (!file || extra.length || ![undefined, '--describe', '--orca'].includes(mode)) {
    throw new Error('Usage: node preview.mjs .recast/mockups/<revision>/index.html [--describe|--orca]');
  }
  const url = previewUrl(file);
  const orca = process.env.ORCA_CLI_COMMAND;
  const command = mode === '--orca' && orca && isAbsolute(orca) && !process.env.CI && !process.env.SSH_CONNECTION && !process.env.SSH_TTY
    ? [orca, 'tab', 'create', '--url', url, '--split', 'right', '--json']
    : browserCommand(url, process.platform, process.env);
  if (mode === '--describe' || !command) {
    console.log(JSON.stringify({ url, status: 'link-only' }));
    return;
  }
  const [bin, ...params] = command;
  const launch = spawnSync(bin, params, { encoding: 'utf8', timeout: 15000 });
  if (bin === orca && launch.status === 0) {
    let page;
    try {
      page = JSON.parse(launch.stdout)?.result?.browserPageId;
    } catch {
      // Keep the URL available when a host returns non-JSON output.
    }
    if (page) {
      console.log(JSON.stringify({ url, status: 'orca', page }));
      return;
    }
  } else if (launch.status === 0) {
    console.log(JSON.stringify({ url, status: 'requested' }));
    return;
  }
  console.log(JSON.stringify({ url, status: 'link-only', error: launch.error?.message || launch.stderr?.trim() || 'Preview unavailable' }));
  process.exitCode = 1;
}

if (process.argv[1] && existsSync(process.argv[1]) && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
