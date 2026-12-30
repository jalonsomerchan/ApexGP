import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args:["--no-sandbox"]});
const url = process.env.URL || "http://127.0.0.1:4191/";
try {
  const page = await browser.newPage({viewport:{width:1280,height:800}});
  const errors = [];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.pad = {connected:true,index:1,id:"Standard test controller",mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0,touched:false}))};
    Object.defineProperty(navigator,"getGamepads",{value:()=>[null,window.pad]});
  });
  const button = name => page.getByRole("button",{name,exact:true});
  const focused = async locator=>locator.evaluate(el=>document.activeElement===el).catch(()=>false);
  const tabTo=async locator=>{
    await locator.waitFor({state:"visible"});
    for(let i=0;i<130;i++){
      if(await focused(locator)) return;
      await page.keyboard.press("Tab");
    }
    throw Error("No keyboard focus: "+await locator.textContent());
  };
  const keyClick=async locator=>{await tabTo(locator);await page.keyboard.press("Enter");};
  const pad=async (id, hold=85)=>{
    await page.evaluate(id=>{window.pad.buttons[id]={pressed:true,value:1,touched:true};},id);
    await page.waitForTimeout(hold);
    await page.evaluate(id=>{window.pad.buttons[id]={pressed:false,value:0,touched:false};},id);
    await page.waitForTimeout(65);
  };
  const padTo=async locator=>{
    await locator.waitFor({state:"visible"});
    for(let i=0;i<85;i++){
      if(await focused(locator)) return;
      if(await page.evaluate(()=>document.activeElement?.matches("[data-menu-scroll]"))) await pad(15);
      else await pad(13);
    }
    throw Error("No pad focus: "+await locator.textContent());
  };
  const padClick=async (locator,hold)=>{await padTo(locator);await pad(0,hold);};
  const dialog=()=>page.getByRole("dialog").last();
  await page.goto(url);
  await button("Carrera rápida").waitFor();
  assert.ok(await focused(button("Carrera rápida")));
  await page.keyboard.press("ArrowRight");
  await page.getByText("Costa Brava",{exact:true}).waitFor();
  await keyClick(button("Ajustes"));
  await page.getByRole("heading",{name:"Ajustes"}).waitFor();
  const volume=page.getByRole("slider",{name:"Volumen"});
  await tabTo(volume);
  const vol=Number(await volume.inputValue());
  await page.keyboard.press("ArrowRight");
  assert.equal(Number(await volume.inputValue()),vol+1);
  // A real Gamepad API event on a range must also update the React value.
  await pad(15);
  assert.equal(Number(await volume.inputValue()),vol+2);
  await padClick(button("Gráficos"),700); // held A must not activate a choice immediately.
  await dialog().getByRole("heading",{name:"Gráficos"}).waitFor();
  assert.ok(await focused(dialog().getByRole("button",{name:"Alto",exact:false})));
  await pad(12); // Medio
  await pad(0);
  assert.match(await button("Gráficos").innerText(),/Medio/);
  const check=page.getByRole("checkbox",{name:"Trazada"});
  await padTo(check);
  const before=await check.isChecked();
  await pad(0);
  assert.notEqual(await check.isChecked(),before);
  await keyClick(button("Acelerar"));
  await dialog().getByRole("heading",{name:"Acelerar"}).waitFor();
  await keyClick(dialog().getByRole("button",{name:"W",exact:true}));
  assert.match(await button("Acelerar").innerText(),/KeyW/);
  await page.keyboard.press("Escape");
  await button("Carrera rápida").waitFor();
  // Name, color and paid driver selection via the controller.
  await padClick(button("Mi escudería"));
  await page.getByRole("heading",{name:"Mi escudería"}).waitFor();
  await padClick(button("Teclado en pantalla"));
  await dialog().getByRole("heading",{name:"Nombre de la escudería"}).waitFor();
  if (await dialog().getByRole("button",{name:"Borrar todo",exact:true}).isEnabled()) await padClick(dialog().getByRole("button",{name:"Borrar todo",exact:true}));
  await padClick(dialog().getByRole("button",{name:"Q",exact:true}));
  await padClick(dialog().getByRole("button",{name:"Aceptar",exact:true}));
  assert.equal(await page.getByRole("textbox",{name:"Nombre de la escudería"}).inputValue(),"Q");
  await padClick(button("Color base"));
  await dialog().getByRole("heading",{name:"Color base"}).waitFor();
  await padClick(dialog().getByRole("button",{name:"#ff7900",exact:true}));
  const red=dialog().getByRole("slider",{name:"Rojo"});
  await padTo(red);
  await pad(14);
  assert.equal(Number(await red.inputValue()),254);
  await padClick(dialog().getByRole("button",{name:"Aceptar color"}));
  assert.equal(await button("Color base").locator(".color-swatch").evaluate(el=>el.style.background),"rgb(254, 121, 0)");
  await padClick(button("Titular"));
  await dialog().getByRole("heading",{name:"Titular"}).waitFor();
  const budget=await page.locator(".cols section h2").first().innerText();
  await pad(13); // navigation alone cannot purchase a driver
  assert.equal(await page.locator(".cols section h2").first().innerText(),budget);
  await pad(1);
  assert.equal(await page.getByRole("dialog").count(),0);
  await pad(1);
  await button("Carrera rápida").waitFor();
  console.log("Settings, bindings, team name, color, driver confirmation: OK");
  // All six game modes using only keyboard, including pause and result flows.
  for(const name of ["Campeonato","Mi escudería","Entrenamiento libre","Clasificación","Contrarreloj","Carrera rápida"]){
    await keyClick(button(name));
    if(name==="Mi escudería") await keyClick(button("Temporada"));
    if(["Campeonato","Mi escudería"].includes(name)) await keyClick(button("Siguiente GP"));
    await keyClick(button("Configurar coche"));
    const wing=page.getByRole("slider",{name:"Carga aerodinámica"});
    await tabTo(wing);
    const v=Number(await wing.inputValue());
    await page.keyboard.press("ArrowRight");
    assert.equal(Number(await wing.inputValue()),Math.min(100,v+1));
    await keyClick(button("Salir a pista"));
    await page.locator(".surface canvas").first().waitFor();
    await page.waitForTimeout(140);
    await page.keyboard.press("Escape");
    await page.getByRole("heading",{name:"Pausa"}).waitFor();
    await padClick(button("Próximo juego"));
    await dialog().getByRole("heading",{name:"Próximo juego"}).waitFor();
    await pad(13);
    await pad(0);
    // Pause menu is still open; gamepad B must resume, not toggle the limiter.
    const limiter=page.locator('.tools button[aria-label="Limitador"]');
    assert.equal(await limiter.getAttribute("class"),"");
    await pad(1);
    await page.getByRole("heading",{name:"Pausa"}).waitFor({state:"hidden"});
    assert.equal(await limiter.getAttribute("class"),"");
    await pad(9);
    await page.getByRole("heading",{name:"Pausa"}).waitFor();
    if(["Entrenamiento libre","Contrarreloj"].includes(name)){
      await padClick(button("Finalizar"));
      await page.getByRole("heading",{name:"Resultados"}).waitFor();
      await keyClick(button("Continuar"));
    }else{
      await padClick(button("Abandonar"));
      await button("Configurar coche").waitFor({timeout:5000}).catch(async e=>{console.error("After abandon:",name,await page.locator("body").innerText());throw e;});
      await page.keyboard.press("Escape");
      if(["Campeonato","Mi escudería"].includes(name)) await page.keyboard.press("Escape");
      if(name==="Mi escudería") await page.keyboard.press("Escape");
    }
    await button("Carrera rápida").waitFor();
    console.log(name+": OK");
  }
  assert.deepEqual(errors,[]);
  console.log("PASS");
}finally{await browser.close();}
