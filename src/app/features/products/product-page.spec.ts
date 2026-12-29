import { TestBed } from '@angular/core/testing';
import { ApiError } from '@core/api/api-error';
import { ImageRef, Product } from '@core/models/partner';
import { openPage } from '../../testing/pages';
import { ProductPage } from './product-page';

const size = (name: string, width: number) => ({ url: `https://images.example.com/${name}.webp`, width, height: width });
const photo = (id: string, cover = false): ImageRef => ({
  id,
  url: `https://images.example.com/${id}-full.webp`,
  cover,
  sizes: { card: size(`${id}-card`, 480), page: size(`${id}-page`, 960), full: size(`${id}-full`, 960) },
});

function product(over: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    name: 'Blue bowl',
    description: null,
    category: 'POTTERY_CERAMICS',
    materials: [],
    manufacturingProcess: null,
    sale: null,
    workshop: null,
    status: 'DRAFT',
    publishedAt: null,
    publishProblems: [],
    hiddenAt: null,
    hiddenReason: null,
    images: [],
    coverUrl: null,
    coverSizes: null,
    sustainability: null,
    createdAt: '2026-12-25T10:00:00Z',
    updatedAt: '2026-12-25T10:00:00Z',
    ...over,
  };
}

const GET = 'GET /artisan/products/p1';
const PUBLISH = 'POST /artisan/products/p1/publish';
const open = (answers: Record<string, unknown>, query = '') =>
  openPage(ProductPage, `/products/p1${query}`, { 'GET /artisan/me': { exportEligible: true }, ...answers }, undefined, 'products/:id');

describe('a product page', () => {
  it('says that MarocSphere hides it, why, and offers no publishing', async () => {
    const page = await open({ [GET]: product({ status: 'UNPUBLISHED', hiddenAt: '2026-12-28T10:00:00Z', hiddenReason: 'The photo is not yours.' }) });
    expect(page.text()).toContain('LISTING.HIDDEN_SINCE');
    expect(page.text()).toContain('The photo is not yours.');
    expect(page.button('PRODUCT.PUBLISH').disabled).toBe(true);
  });

  it('reads the reason when it was hidden after the page was opened', async () => {
    let hidden = false;
    const page = await open({
      [GET]: () => product(hidden ? { hiddenAt: '2026-12-28T10:00:00Z', hiddenReason: 'Counterfeit.' } : {}),
      [PUBLISH]: () => {
        hidden = true;
        return new ApiError('PRODUCT_HIDDEN', '', 409);
      },
    });
    await page.press('PRODUCT.PUBLISH');
    await page.settle();
    expect(page.text()).toContain('Counterfeit.');
  });

  it('offers the link again when the address is not confirmed', async () => {
    const page = await open({ [GET]: product(), [PUBLISH]: new ApiError('EMAIL_NOT_VERIFIED', '', 403) });
    await page.press('PRODUCT.PUBLISH');
    expect(page.text()).toContain('EMAIL_VERIFICATION.REFUSED');
    expect(page.button('EMAIL_VERIFICATION.SEND_AGAIN')).toBeTruthy();
  });

  it('lists in our own words what is missing, a sentence it does not know as it is', async () => {
    const problems = ['Give the HS code to ship the product abroad', 'Something new'];
    const page = await open({ [GET]: product({ status: 'PUBLISHED', publishProblems: problems }) });
    expect(page.text()).toContain('LISTING.NOT_SOLD_ABROAD');
    expect(page.text()).toContain('PUBLISH_PROBLEM.HS_CODE');
    expect(page.text()).toContain('Something new');
  });

  it('gives an HS code as an example only where one was confirmed', async () => {
    const hint = async (category: Product['category']) => {
      const page = await open({ [GET]: product({ category }) });
      return ['hsCode', 'description'].map((f) => page.el.querySelector<HTMLInputElement>('#customs-' + f)!.placeholder);
    };
    expect(await hint('POTTERY_CERAMICS')).toEqual(['6912.00', 'Glazed earthenware cooking pot']);
    TestBed.resetTestingModule();
    expect(await hint('LEATHERWORK')).toEqual(['', 'Handmade leather handbag']);
  });

  it('gives the browser each size once', async () => {
    const image = photo('i1', true);
    const page = await open({ [GET]: product({ images: [image], coverUrl: image.url, coverSizes: image.sizes }) });
    const img = page.el.querySelector('app-photo img')!;
    expect(img.getAttribute('srcset')).toBe('https://images.example.com/i1-card.webp 480w, https://images.example.com/i1-full.webp 960w');
  });
});

describe('sending photos', () => {
  const file = (name: string, type = 'image/jpeg') => new File(['x'], name, { type });

  async function choose(page: Awaited<ReturnType<typeof open>>, files: File[]) {
    const input = page.el.querySelector<HTMLInputElement>('app-image-manager input[type=file]')!;
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    input.dispatchEvent(new Event('change'));
    for (let i = 0; i < 5; i++) await page.settle();
  }

  it('goes on after a photo that is refused for itself, and names it', async () => {
    const answers = [new ApiError('UPLOAD_IMAGE_UNREADABLE', '', 400), photo('i2')];
    const page = await open(
      { [GET]: product(), 'POST /artisan/products/p1/images?cover=false': () => answers.shift(), 'GET /artisan/products/p1/images': [photo('i2', true)] },
      '?tab=images',
    );
    await choose(page, [file('broken.jpg'), file('notes.pdf', 'application/pdf'), file('good.jpg')]);
    expect(page.api.sent('POST /artisan/products/p1/images?cover=false')).toHaveLength(2);
    expect(page.text()).toContain('broken.jpg – IMAGES.ERROR_UNREADABLE');
    expect(page.text()).toContain('notes.pdf – IMAGES.ERROR_NOT_IMAGE');
    expect(page.el.querySelectorAll('app-image-manager app-photo')).toHaveLength(1);
  });

  it('stops when the API takes no more photos', async () => {
    const page = await open(
      { [GET]: product(), 'POST /artisan/products/p1/images?cover=false': new ApiError('UPLOAD_BUSY', '', 503), 'GET /artisan/products/p1/images': [] },
      '?tab=images',
    );
    await choose(page, [file('a.jpg'), file('b.jpg')]);
    expect(page.api.sent('POST /artisan/products/p1/images?cover=false')).toHaveLength(1);
    expect(page.text()).toContain('IMAGES.ERROR_BUSY');
  });
});
