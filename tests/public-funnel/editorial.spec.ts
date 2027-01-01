import { test, expect } from '@playwright/test';
const essay = '/articles/when-civilization-can-no-longer-understand-itself';
const note = '/research/reading-a-public-exposure-snapshot';
const documentTrust = '/research/document-trust-boundary';
for (const width of [1440,390]) {
  test(`editorial discovery and reading at ${width}`, async ({page}, info) => {
    await page.setViewportSize({width,height:900});
    const errors:string[]=[]; page.on('pageerror', e=>errors.push(e.message));
    await page.route('**/api/ask-witnessops', r=>r.fulfill({status:204}));
    expect((await page.goto('/research'))?.status()).toBe(200);
    const main=page.locator('main');
    await expect(main.getByRole('heading',{level:1})).toHaveText('WitnessOps Research');
    const investigation=main.getByRole('region',{name:'When a document asks an agent to act',exact:true});
    const leadLink=investigation.getByRole('link',{name:/When a document asks an agent to act/});
    await expect(leadLink).toHaveAttribute('href', documentTrust);
    await expect(investigation).toContainText('Latest publication');
    await expect(investigation).toContainText('Eight offline control checks');
    await expect(investigation).toContainText('A historical research lead remains separate from the new synthetic results.');
    await expect(investigation.locator('time')).toHaveAttribute('datetime','2026-11-28');
    await expect(investigation.locator('time')).toHaveText('28 November 2026');
    const archive=main.getByRole('region',{name:'Publications',exact:true});
    await expect(archive.locator(`a[href="${note}"]`)).toHaveCount(1);
    await expect(archive.locator(`a[href="${essay}"]`)).toHaveCount(1);
    await expect(main.locator('a[href^="/chronicles"]')).toHaveCount(0);
    await expect(archive.getByRole('complementary',{name:'Fiction'})).toHaveCount(0);
    for(const href of [documentTrust,note,essay]) {
      await expect(main.locator(`a[href="${href}"]`)).toHaveCount(1);
    }
    await expect(archive).toHaveAttribute('id','publications');
    await expect(archive.getByRole('link')).toHaveText([/How to read a public exposure snapshot/, /When Civilization Can No Longer Understand Itself/]);
    await expect(main.getByRole('navigation',{name:'Research sections'})).toHaveCount(0);
    await expect(main.locator('img')).toHaveCount(0);
    await expect(main.getByRole('heading',{name:/Evidence behind the investigation|Open questions/})).toHaveCount(0);
    for(const publication of [{url:essay,type:'Essay',date:'2026-09-03',display:/^3 Sept? 2026$/}, {url:note,type:'Research note',date:'2026-09-10',display:/^10 Sept? 2026$/}]){
      const entry=archive.locator('article, li').filter({has:page.locator(`a[href="${publication.url}"]`)});
      await expect(entry).toContainText(publication.type);
      await expect(entry.locator('time')).toHaveAttribute('datetime',publication.date);
      await expect(entry.locator('time')).toHaveText(publication.display);
    }
    await page.screenshot({path:info.outputPath(`research-${width}.png`),fullPage:true,animations:'disabled'});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(width===390){
      const skip=page.getByRole('link',{name:'Skip to main content',exact:true});
      await page.keyboard.press('Tab');
      await expect(skip).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(main).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(leadLink).toBeFocused();
      await page.keyboard.press('Enter');
    }else await leadLink.click();
    await expect(page).toHaveURL(new RegExp(documentTrust+'$'));
    const researchArticle=page.locator('[data-editorial-article]');
    await expect(researchArticle).toContainText(/original submission archive and execution logs have not been recovered/i);
    await expect(researchArticle).toContainText('No model was called and no data was sent to a real recipient.');
    await expect(researchArticle).toContainText('not a live model security evaluation or a reproduction of the historical experiment');
    const artifact=researchArticle.getByRole('link',{name:/control summary/i});
    await expect(artifact).toHaveAttribute('href','/research/document-trust-control-summary.json');
    const artifactResponse=await page.request.get('/research/document-trust-control-summary.json');
    expect(artifactResponse.status()).toBe(200);
    const summary=await artifactResponse.json();
    expect(summary).toMatchObject({
      passed:8,total:8,model_calls:0,denied_action_cases:5,receiver_rows_in_denied_cases:0,approved_positive_receiver_rows:1,
    });
    expect(summary.limitations).toContainEqual(expect.stringMatching(/no live model.*production deployment tested/i));
    await page.goBack();
    await expect(page).toHaveURL(/\/research(?:#main-content)?$/);
    await expect(archive.getByRole('heading',{name:'Publications',exact:true})).toBeVisible();
    for (const [path,type,title,publishedAt,modifiedAt] of [
      [essay,'Essay','When Civilization Can No Longer Understand Itself','2026-09-03','2026-09-03'],
      [note,'Research note','How to read a public exposure snapshot','2026-09-10','2026-09-10'],
      [documentTrust,'Research note','When a document asks an agent to act','2026-11-28','2026-11-30'],
    ]) {
      expect((await page.goto(path))?.status()).toBe(200);
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','https://witnessops.com'+path);
      const article=page.locator('[data-editorial-article]');
      const hero=page.locator('[data-editorial-hero]');
      if(path===essay){
        await expect(hero.locator('img')).toBeVisible();
        await expect(hero.locator('img')).toHaveAttribute('alt',/^Illustration of /);
        await expect.poll(()=>hero.locator('img').evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
        const heroBox=(await hero.boundingBox())!;
        expect(heroBox.width).toBeLessThanOrEqual(1200);
        expect(heroBox.width/heroBox.height).toBeCloseTo(width===390?16/9:16/5,1);
      }else await expect(hero).toHaveCount(0);
      await expect(article.getByRole('heading',{level:1})).toHaveText(title);
      await expect(article.locator('header')).toContainText(type);
      const box=await article.boundingBox();expect(box!.width).toBeLessThanOrEqual(760);expect(box!.width).toBeGreaterThan(width===390?300:700);
      await expect(article.locator('h2').first()).toHaveCSS('font-family',/Inter/);
      const data=await page.locator('script[type="application/ld+json"]').textContent();const json=JSON.parse(data!);
      expect(json.mainEntityOfPage).toBe('https://witnessops.com'+path);expect(json.headline).toBe(title);
      expect(json.datePublished).toBe(publishedAt);expect(json.dateModified).toBe(modifiedAt);
      // Public pages no longer mount the assistant widget (Design 2026-11-13).
      const launcher=page.getByRole('button',{name:/^Ask (WitnessOps|Sovereign)$/});await expect(launcher).toHaveCount(0);
      await page.screenshot({path:info.outputPath(`${path.split('/').pop()}-${width}.png`)});
      await article.locator('h2').first().scrollIntoViewIfNeeded();await expect(launcher).toHaveCount(0);
      await page.screenshot({path:info.outputPath(`${path.split('/').pop()}-body-${width}.png`)});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
    await page.locator('#site-footer').scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath(`footer-${width}.png`)});
    await expect(page.locator('#site-footer').getByRole('link',{name:'Research',exact:true})).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}
test('sitemap lists each editorial URL exactly once', async ({request})=>{
  const response=await request.get('/sitemap.xml');expect(response.status()).toBe(200);const xml=await response.text();
  for(const path of [essay,note,documentTrust])expect(xml.split(`<loc>https://witnessops.com${path}</loc>`).length-1).toBe(1);
});
