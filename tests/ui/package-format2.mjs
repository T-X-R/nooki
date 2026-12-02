import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1100,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(`${process.env.UI_BASE_URL||'http://127.0.0.1:1420'}/tests/ui/fixtures/package-format2.html`)
 await page.getByLabel('选择能力包文件').setInputFiles({name:'example.quick.capability.zip',mimeType:'application/zip',buffer:Buffer.from('synthetic archive')})
 await page.getByText('无页面命令包',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'确认安装',exact:true}).isDisabled(),true)
 await page.getByRole('status').filter({hasText:'当前系统无法运行'}).waitFor()
 assert.equal(await page.getByRole('checkbox').count(),0);assert.equal(await page.evaluate(()=>window.qa.installs),0);assert.deepEqual(errors,[])
 await page.screenshot({path:'/tmp/nooki-format2-ui.png',fullPage:true})
 console.log('Format-2 import UI passed: static metadata is visible and unsupported activation is disabled.')
}finally{await browser.close()}
