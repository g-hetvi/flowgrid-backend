import {createApp} from './app.js';
import {connectDb,closeDb} from './db.js';
import {config} from './config.js';
await connectDb();const {app,routes}=createApp();const server=app.listen(config.port,config.host,()=>console.log(`FlowGrid API on port ${config.port}; ${routes.length} endpoints; docs /docs (development only)`));
function stop(){server.close(async()=>{await closeDb();process.exit(0);});setTimeout(()=>process.exit(1),10000).unref();}process.on('SIGTERM',stop);process.on('SIGINT',stop);
