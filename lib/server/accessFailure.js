import {json} from './http.js';
import {serverLog} from './logger.js';

// Never expose provider responses, database URIs or credentials in API errors.
export function failureCode(err){
 const message=String(err?.message||'');
 if(message==='MONGODB_URI is missing')return 'DB_CONFIG';
 if(err?.code===18||/bad auth|authentication failed/i.test(message))return 'DB_AUTH';
 if(err?.code===13||/not authorized on/i.test(message))return 'DB_PERMISSION';
 if(['MongoParseError','MongoInvalidArgumentError'].includes(err?.name))return 'DB_URI';
 if(['ENOTFOUND','ESERVFAIL','EAI_AGAIN'].includes(err?.code))return 'DB_DNS';
 if(/Mongo(ServerSelection|Network|Topology)|MongoTimeout/.test(err?.name)||['ETIMEDOUT','ECONNREFUSED'].includes(err?.code))return 'DB_CONNECT';
 if(err?.name?.startsWith('Mongo'))return 'DB_OPERATION';
 if(['Recovery not configured','Invalid account email','HTTPS required'].includes(message)||err?.code==='ERR_INVALID_URL')return 'MAIL_CONFIG';
 if(err?.mailStatus)return 'MAIL_DELIVERY';
 if(message==='SESSION_SECRET is missing')return 'SESSION_CONFIG';
 return 'SERVER_ERROR';
}
export function accessFailure(error,operation){
 const code=failureCode(error);
 const message=code==='SESSION_CONFIG'?(process.env.NODE_ENV==='development'?'Session setup missing. Run npm run setup:local in the CRM folder and restart the app.':'Session setup incomplete. Contact your administrator.'):
   code.startsWith('DB_')?'The app cannot access its database. Contact the site administrator.':
   code==='MAIL_CONFIG'?'Password recovery is not configured on this server.':
   code==='MAIL_DELIVERY'?'The verification email could not be sent.':
   'The server could not complete this request.';
 serverLog('error',operation,{code,providerStatus:error?.mailStatus||undefined,dbCode:typeof error?.code==='number'?error.code:undefined});
 return json({error:message+' ('+code+')',code},code==='SERVER_ERROR'?500:503);
}
