import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DANGEROUS = /(innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\s*\()/;
const SECRETS =
  /(private_key|client_secret|service_account|BEGIN (RSA )?PRIVATE KEY|access_token)/i;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);

    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const problems = [];

for (const file of walk('js').filter((path) => path.endsWith('.js'))) {
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      if (DANGEROUS.test(line))
        problems.push(`${file}:${index + 1} HTML dinâmico → ${line.trim()}`);
    });
}

const config = readFileSync('js/config.js', 'utf8');

if (SECRETS.test(config)) problems.push('js/config.js contém algo parecido com segredo.');

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}

console.log('OK: nenhum innerHTML/eval nos módulos e config.js só com configuração pública.');
