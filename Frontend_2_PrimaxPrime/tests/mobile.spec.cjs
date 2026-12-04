const {test,expect}=require('@playwright/test');
test('build: navegación, tamaños móviles, textos largos y contenido libre de barra',async({page})=>{const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');await page.getByLabel(/^Correo(?: o DNI)?$/,{exact:true}).fill('demo@primaxprime.pe');await page.getByLabel('Contraseña',{exact:true}).fill('FixtureOnly123');await page.getByRole('button',{name:'Iniciar sesión',exact:true}).click();await expect(page.getByRole('heading',{name:'Hola, Diego'})).toBeVisible();const marker=await page.evaluate(()=>window.__navigationMarker=Math.random());for(const name of ['Consumos','Beneficios','Membresía','Ayuda','Inicio']){await page.getByRole('navigation').getByRole('link',{name,exact:true}).click();await expect(page.getByRole('navigation').getByRole('link',{name,exact:true})).toHaveAttribute('aria-current','page');expect(await page.evaluate(()=>window.__navigationMarker)).toBe(marker);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));expect(await page.evaluate(()=>document.querySelector('main').getBoundingClientRect().bottom<=document.querySelector('nav').getBoundingClientRect().top)).toBe(true);}await page.getByRole('navigation').getByRole('link',{name:'Membresía',exact:true}).click();await page.getByLabel('Nombre en este dispositivo',{exact:true}).fill('Diego '.repeat(12));await page.getByRole('button',{name:'Guardar cambios'}).click();await page.getByRole('navigation').getByRole('link',{name:'Inicio',exact:true}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.reload();await expect(page.getByRole('heading',{name:/Hola, Diego/})).toBeVisible();expect(errors).toEqual([]);});
test('recarga, persistencia, historial, canje y preferencias',async({page})=>{await page.goto('/');await page.getByLabel(/^Correo(?: o DNI)?$/,{exact:true}).fill('demo@primaxprime.pe');await page.getByLabel('Contraseña',{exact:true}).fill('FixtureOnly123');await page.getByRole('button',{name:'Iniciar sesión',exact:true}).click();await page.getByLabel('Seleccionar vehículo').selectOption('DEF-456');await page.getByRole('button',{name:'Recargar saldo'}).click();await page.getByLabel('Monto en soles').fill('50');await page.getByRole('button',{name:'Confirmar recarga'}).click();await expect(page.locator('.balance')).toContainText('50.00');await page.reload();await expect(page.getByLabel('Seleccionar vehículo')).toHaveValue('DEF-456');await expect(page.locator('.balance')).toContainText('50.00');await page.getByRole('navigation').getByRole('link',{name:'Consumos',exact:true}).click();await page.getByRole('tab',{name:'Recargas',exact:true}).click();await expect(page.locator('.movement').first()).toContainText('50.00');await page.locator('.movement').first().getByRole('button',{name:'Ver detalle'}).click();await expect(page.getByRole('dialog')).toContainText('PRIME-001');await page.getByRole('button',{name:'Cerrar',exact:true}).click();await page.getByRole('navigation').getByRole('link',{name:'Beneficios',exact:true}).click();await page.getByRole('button',{name:'Ver beneficio'}).nth(1).click();await page.getByRole('button',{name:'Canjear por 400 puntos'}).click();await expect(page.locator('.mini-points')).toContainText('2,050');await expect(page.locator('.coupon')).toHaveCount(1);await page.getByRole('navigation').getByRole('link',{name:'Membresía',exact:true}).click();await page.getByLabel('Notificaciones de promociones').uncheck();await page.reload();await page.getByRole('navigation').getByRole('link',{name:'Membresía',exact:true}).click();await expect(page.getByLabel('Notificaciones de promociones')).not.toBeChecked();});

test('tarjeta de feria en Inicio, código destacado en Membresía y navegación fija', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel(/^Correo(?: o DNI)?$/, { exact: true }).fill('demo@primaxprime.pe');
  await page.getByLabel('Contraseña', { exact: true }).fill('FixtureOnly123');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  const card = page.getByRole('article', { name: 'Tarjeta de membresía de Inicio' });
  await expect(card).toContainText('Mi membresía');
  await expect(card.locator('.member-card-number')).toContainText('PRIME-001');
  await expect(card.locator('.balance')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(card).toHaveCSS('display', 'block');
  await expect(card.getByRole('progressbar')).toBeVisible();
  expect(await card.evaluate(el => {
    const cardBounds = el.getBoundingClientRect();
    return cardBounds.right <= innerWidth && [...el.children].every(child => {
      const { left, right } = child.getBoundingClientRect();
      return left >= cardBounds.left && right <= cardBounds.right;
    });
  })).toBe(true);
  await expect(page.getByRole('region', { name: 'Tarjeta de membresía' })).toHaveCount(0);
  await expect(page.locator('.member-number')).toHaveCount(0);

  const navigation = page.getByRole('navigation');
  await navigation.getByRole('link', { name: 'Membresía' }).click();
  const code = page.getByRole('region', { name: 'Tarjeta de membresía' }).locator('strong');
  await expect(code).toHaveText('PRIME-001');
  const centerOffset = await code.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    const card = el.closest('.member-number').getBoundingClientRect();
    return Math.abs(text.left + text.width / 2 - card.left - card.width / 2);
  });
  expect(centerOffset).toBeLessThan(2);
  expect(await code.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(39);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect(navigation).toBeInViewport();
  expect(await navigation.evaluate(el => Math.abs(el.getBoundingClientRect().bottom - innerHeight))).toBeLessThan(2);
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeInViewport();
  await navigation.getByRole('link', { name: 'Inicio' }).click();
  await expect(page.locator('.member-number')).toHaveCount(0);
});

test.beforeEach(async({context})=>require('./api-fixture.cjs').installApi(context));

test('Bonus conserva los puntos del backend en las tres vistas', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel(/^Correo(?: o DNI)?$/, { exact: true }).fill('demo@primaxprime.pe');
  await page.getByLabel('Contraseña', { exact: true }).fill('FixtureOnly123');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  const expected = await page.evaluate(() => new Intl.NumberFormat('es-PE').format(2450));
  const points = page.getByRole('region', { name: 'Puntos Bonus' });
  await expect(points.locator('.bonus-card-icon')).toBeVisible();
  await expect(points.locator('strong')).toContainText(expected);
  await expect(points.getByRole('button', { name: 'Ver mis puntos' })).toBeVisible();
  for (const [tab, selector] of [['Consumos', '.available'], ['Beneficios', '.mini-points']]) {
    await page.getByRole('navigation').getByRole('link', { name: tab, exact: true }).click();
    await expect(page.locator(selector).locator('.bonus-card-icon')).toBeVisible();
    await expect(page.locator(selector)).toContainText(expected);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('verifica una cuenta desde Mi membresía con el proveedor local', async ({ page }) => {
  await page.route('**/auth/account-verification**', async route => {
    const path = new URL(route.request().url()).pathname;
    const data = path.endsWith('/request') ? { provider: 'local-demo', challenge: 'fixture', demoCode: '012345' }
      : path.endsWith('/confirm') ? { verified: true } : { provider: 'local-demo', verified: false };
    if (path.endsWith('/confirm')) expect(route.request().postDataJSON()).toEqual({ challenge: 'fixture', code: '012345' });
    await route.fulfill({ json: data });
  });
  await page.goto('/');
  await page.getByLabel(/^Correo(?: o DNI)?$/, { exact: true }).fill('demo@primaxprime.pe');
  await page.getByLabel('Contraseña', { exact: true }).fill('FixtureOnly123');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Membresía' }).click();
  await page.getByRole('button', { name: 'Verificar mi cuenta' }).click();
  await page.getByRole('button', { name: 'Solicitar código' }).click();
  await expect(page.getByRole('dialog')).toContainText('Código de demostración: 012345');
  await page.getByLabel('Código de seis dígitos').fill('012345');
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByRole('dialog')).toContainText('Verificación completada.');
});


test('saldo disponible, retención, pendiente y concordancia de Bonus', async ({ page }) => {
  let balancePoints = 0;
  await page.route('**/api/v1/memberships/me', route => route.fulfill({
    json: { user: { name: 'Diego' }, number: 'PRIME-001', points: balancePoints, pendingBalance: 3, vehicles: [] },
  }));
  await page.route('**/api/v1/memberships/me/wallet', route => route.fulfill({
    json: { balance: '11.00', available: '7.00', reserved: '4.00', total: '11.00', movements: [] },
  }));
  await page.goto('/');
  await page.getByLabel(/^Correo(?: o DNI)?$/, { exact: true }).fill('demo@primaxprime.pe');
  await page.getByLabel('Contraseña', { exact: true }).fill('FixtureOnly123');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.locator('.member-card .balance')).toContainText('7.00');
  await expect(page.locator('.balance-note')).toContainText('4.00');
  await expect(page.locator('.pending-balance')).toContainText('3.00');
  const bonus = page.getByRole('region', { name: 'Puntos Bonus' });
  for (const [amount, message] of [[0, 'puntos acumulados'], [1, 'punto acumulado'], [2, 'puntos acumulados']]) {
    if (amount) {
      balancePoints = amount;
      await page.reload();
    }
    await expect(bonus.locator('.bonus-card-icon')).toBeVisible();
    await expect(bonus.locator('strong')).toHaveText(`${amount} ${message}`);
  }
});
