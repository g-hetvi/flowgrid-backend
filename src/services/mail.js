import nodemailer from 'nodemailer';
import { config } from '../config.js';
export async function sendReset(email,token) {
  const link=new URL(config.resetUrl); link.searchParams.set('token',token);
  if(process.env.SMTP_HOST){const transporter=nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:Number(process.env.SMTP_PORT)===465, ...(process.env.SMTP_USER?{auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASSWORD}}:{})}); await transporter.sendMail({from:process.env.MAIL_FROM,to:email,subject:'FlowGrid password reset',text:`Reset your password within 30 minutes: ${link.href}`}); return;}
  if(!config.production && process.env.DEV_LOG_RESET_LINK==='true') {console.log(`[DEV ONLY] Reset link for ${email}: ${link.href}`);return;}
  throw new Error('SMTP not configured');
}
