import express from 'express';
import {fileURLToPath} from 'node:url';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import {config} from './config.js';
import {authenticate} from './security.js';
import {routeRegistry,errorHandler,HttpError} from './http.js';
import {pingDb} from './db.js';
import {authRoutes} from './routes/auth.js';
import {companyRoutes} from './routes/company.js';
import {parcelRoutes} from './routes/parcels.js';
import {capacityRoutes} from './routes/capacities.js';
import {matchingRoutes} from './routes/matching.js';
import {handoverRoutes} from './routes/handovers.js';
import {adminRoutes} from './routes/admin.js';
export const modules=[authRoutes,companyRoutes,parcelRoutes,capacityRoutes,matchingRoutes,handoverRoutes,adminRoutes];
export function createApp(){const app=express();app.disable('x-powered-by');
  app.use(helmet({contentSecurityPolicy:{directives:{...helmet.contentSecurityPolicy.getDefaultDirectives(),'img-src':["'self'",'data:'],'style-src':["'self'","'unsafe-inline'"]}}}));
  app.use(cors({origin:(origin,cb)=>!origin||config.corsOrigins.includes(origin)?cb(null,true):cb(new HttpError(403,'Origin not allowed','CORS_DENIED'))}));
  app.use(express.json({limit:'256kb'}));
  const handler=(req,res)=>res.status(429).json({error:{code:'RATE_LIMIT',message:'Too many requests; try again later'}});
  app.use('/api',rateLimit({windowMs:60000,limit:300,standardHeaders:'draft-7',legacyHeaders:false,handler}));
  const authLimiter=rateLimit({windowMs:15*60000,limit:50,standardHeaders:'draft-7',legacyHeaders:false,handler});
  const {route,spec,routes}=routeRegistry(app,authenticate,authLimiter);
  for(const register of modules)register(route);
  app.get('/health',async(req,res)=>{try{await pingDb();res.json({status:'UP'});}catch{res.status(503).json({status:'DOWN'});}});
  // Local Swagger console is an API tester, not a production admin UI.
  if(!config.production){app.use('/admin',express.static(fileURLToPath(new URL('../public/admin/',import.meta.url))));app.get('/openapi.json',(req,res)=>res.json(spec));app.use('/docs',swaggerUi.serve,swaggerUi.setup(spec,{swaggerOptions:{persistAuthorization:false}}));}
  app.use((req,res)=>res.status(404).json({error:{code:'NOT_FOUND',message:'Endpoint not found'}}));app.use(errorHandler);return {app,spec,routes};
}
