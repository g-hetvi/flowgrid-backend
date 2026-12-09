import {writeFileSync} from 'node:fs';
import {createApp} from '../src/app.js';
const {spec,routes}=createApp();writeFileSync('openapi.json',JSON.stringify(spec,null,2));console.log(`${routes.length} routes exported to openapi.json`);
