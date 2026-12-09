import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
if (existsSync('.env')) {
  console.log('.env already exists. Preserving your settings.');
} else {
  const admin='FG-'+randomBytes(18).toString('hex');
  const rabbit='FG-'+randomBytes(18).toString('hex');
  const template=readFileSync('.env.example','utf8');
  writeFileSync('.env',template.replaceAll('change-this-admin-password-123',admin).replaceAll('change-this-local-rabbit-password',rabbit),{flag:'wx',mode:0o600});
  console.log('Created .env with generated administrator and RabbitMQ passwords.');
}
console.log('Open .env locally to see your credentials. Do not share or commit it.');
