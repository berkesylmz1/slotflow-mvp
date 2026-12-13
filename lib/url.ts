export function appOrigin(req:Request){
 const configured=process.env.NEXT_PUBLIC_SITE_URL;
 if(configured&&/^https:\/\//.test(configured))return configured.replace(/\/$/,'');
 const url=new URL(req.url);return `${url.protocol}//${url.host}`;
}
