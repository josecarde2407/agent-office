import { buildServer } from '../../src/server.mjs';
let app;
try {
  ({app}=buildServer({env:{AO_DATABASE_PATH:process.argv[2]},executionClock:{setTimeout:()=>1,clearTimeout(){}}}));
  await app.ready();
  process.on('message',async message=>{
    try{
      if(message==='close'){await app.close();process.send({closed:true},()=>process.disconnect());return;}
      const response=await app.inject(message);
      process.send({status:response.statusCode,body:response.json()});
    }catch(error){process.send({error:error.message});}
  });
  process.send({ready:true});
}catch(error){
  if(app)await app.close();
  process.send({error:error.message},()=>process.disconnect());
  process.exitCode=1;
}
