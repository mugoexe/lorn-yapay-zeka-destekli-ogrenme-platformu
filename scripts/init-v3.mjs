import { readFileSync,writeFileSync,closeSync,openSync } from "node:fs"
import {randomBytes} from "node:crypto"
const config=readFileSync(".env.example","utf8").replace(/^AUTH_SECRET=.*$/m,'AUTH_SECRET="'+randomBytes(32).toString("hex")+'"')
try{writeFileSync(".env",config,{flag:"wx",mode:0o600})}
catch(e){if(e.code!=="EEXIST")throw e}
closeSync(openSync("prisma/v3.db","a",0o600))
