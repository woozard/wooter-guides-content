// Shared regression cases for the guide content file that wooter.com/guides reads.
//
// This file lives in two repos and must be identical in both:
//   woozard/wooter-guides-content   fixtures/feedFixtures.mjs               run against check.mjs, the publishing checks
//   woozard/apparel-next            src/app/guides/_lib/feedFixtures.mjs    run against guideFeedChecks.ts, the store's checks
// Change it in wooter-guides-content first, then copy it to apparel-next in the same change. The store's test
// holds the SHA-256 of this file, so a copy that differs fails there.
//
// Each case is a whole file as text, with whether wooter.com must accept it. A case that passes one set of
// checks and fails the other means the two have drifted apart.

const A = 'https://apparel-media.s3-accelerate.amazonaws.com/';
const B = 'https://wooter-organizations.s3-accelerate.amazonaws.com/';
const C = 'https://s3-us-west-2.amazonaws.com/wooter-organizations/';

// Guide 1 carries a price and guide 2 a table, so cases can aim at them.
const PRICED = 1;
const TABLED = 2;
const GUIDE_COUNT = 45;

const guide = (n) => {
    const slug = 'guide-' + n;
    const out = {
        slug,
        title: 'Guide ' + n,
        metaTitle: 'Guide ' + n + ' | Wooter',
        metaDescription: 'What it costs and how long it takes.',
        keywords: 'custom jerseys, team uniforms',
        updated: '2026-12-03',
        summary: 'Prices, minimums and lead times.',
        answer: ['Order from a maker that prints on demand.'],
        cta: { label: 'Get a free design', href: '/design-request/products' },
        companies: [
            {
                name: 'Wooter',
                bestFor: 'Teams',
                price: 'From 20 dollars',
                minimum: 'One',
                leadTime: 'Two to three weeks',
                offer: 'Free design',
                limits: 'Made to order',
            },
        ],
        sections: [
            { heading: 'How to choose', paragraphs: ['Start with the fabric.'], items: ['Check the size chart.'] },
        ],
        faq: [{ question: 'How long does it take?', answer: 'About three weeks.' }],
        links: [
            { label: 'All custom uniforms', href: '/search' },
            { label: 'Basketball', href: '/category/basketball' },
        ],
        related: [],
        sources: 'Wooter publishes this guide.',
    };

    if (n === PRICED) {
        out.price = {
            label: 'Custom basketball jersey',
            path: '/products/custom-basketball-jersey',
            t1: '49.99',
            t10: '39.99',
            t51: '29.99',
            checked: 'December 3, 2026',
        };
    }

    if (n === TABLED) {
        out.sections.push({
            heading: 'Sizes',
            paragraphs: [],
            table: {
                head: ['Size', 'Chest'],
                rows: [
                    ['S', '34 to 36'],
                    ['M', '38 to 40'],
                ],
                note: 'Measured in inches.',
            },
        });
    }

    return out;
};

const base = () => ({
    version: 1,
    updated: '2026-12-10',
    guides: Array.from({ length: GUIDE_COUNT }, (unused, n) => guide(n)),
    removed: [],
    categoryGuides: { basketball: ['guide-0', 'guide-1'] },
    photos: {},
});

export const cases = [];

const add = (name, accept, change) => {
    const feed = base();

    if (change) {
        change(feed);
    }

    cases.push({ name, accept, text: JSON.stringify(feed) });
};
const photo = (url) => (feed) => {
    feed.photos = { '/products/x': url };
};

add('good', true);

// Links: a path on wooter.com and nothing else.
add('path_root', true, (feed) => {
    feed.guides[0].links[0].href = '/';
});
add('path_trailing_slash', true, (feed) => {
    feed.guides[0].links[0].href = '/articles/x-y/';
});
add('path_dot_inside_name', true, (feed) => {
    feed.guides[0].links[0].href = '/files/size-chart.v2';
});

const BAD_HREFS = {
    href_two_slashes_host: '//example.com',
    href_two_slashes_host_path: '//example.com/guides',
    href_two_slashes_inside: '/guides//x',
    href_dot_dot: '/guides/../x',
    href_dot: '/guides/./x',
    href_dotfile: '/.env',
    href_full_url: 'https://example.com/',
    href_backslash: '/\\example.com',
    href_query: '/search?q=1',
    href_upper: '/Guides',
    href_long: '/' + 'a'.repeat(300),
    href_empty: '',
    href_space: '/a b',
    href_encoded: '/%2f%2fexample.com',
};

for (const [name, href] of Object.entries(BAD_HREFS)) {
    add(name + '_cta', false, (feed) => {
        feed.guides[0].cta.href = href;
    });
    add(name + '_link', false, (feed) => {
        feed.guides[3].links[0].href = href;
    });
}

add('price_path_two_slashes', false, (feed) => {
    feed.guides[PRICED].price.path = '//example.com/products/x';
});
add('price_path_dot_dot', false, (feed) => {
    feed.guides[PRICED].price.path = '/products/..';
});

// Photos: Wooter's own photo storage and nothing else.
add('photo_home_a', true, photo(A + 'user_1/photos/a-b_1000.webp'));
add('photo_home_b', true, photo(B + 'user_2879/photos/apparel-file-134947_1000.webp'));
add('photo_home_c', true, (feed) => {
    feed.photos = { '/packages/x': C + 'user_2879/photos/apparel-file-885430.webp' };
});
add('photo_encoded_space', true, photo(A + 'user_1/photos/a%20b.webp'));

const BAD_PHOTOS = {
    photo_other_bucket_host: 'https://evil-bucket.s3-accelerate.amazonaws.com/x.webp',
    photo_other_bucket_path: 'https://s3-us-west-2.amazonaws.com/evil-bucket/x.webp',
    photo_step_out: C + '../evil-bucket/x.webp',
    photo_step_out_encoded: C + '%2e%2e/evil-bucket/x.webp',
    photo_step_out_encoded_upper: C + '%2E%2E%2Fevil-bucket/x.webp',
    photo_lookalike_host: 'https://apparel-media.s3-accelerate.amazonaws.com.evil.com/x.webp',
    photo_http: 'http://apparel-media.s3-accelerate.amazonaws.com/x.webp',
    photo_query: A + 'x.webp?x=1',
    photo_two_slashes: A + 'a//x.webp',
    photo_home_only: A,
    photo_other_region: 'https://s3-eu-west-1.amazonaws.com/wooter-organizations/x.webp',
    photo_userinfo: 'https://apparel-media.s3-accelerate.amazonaws.com@evil.com/x.webp',
};

for (const [name, url] of Object.entries(BAD_PHOTOS)) {
    add(name, false, photo(url));
}

add('photo_key_not_a_path', false, (feed) => {
    feed.photos = { '//x': A + 'x.webp' };
});

// Slugs.
add('duplicate_slug', false, (feed) => {
    feed.guides.push(guide(1));
});

// Dates: real days, not in the future.
const BAD_DAYS = {
    impossible: '2026-02-30',
    month_13: '2026-13-01',
    written_out: 'December 3, 2026',
    future: '2999-01-01',
    too_old: '1999-01-01',
    with_time: '2026-12-03T00:00:00Z',
    empty: '',
};

for (const [name, day] of Object.entries(BAD_DAYS)) {
    add('updated_' + name, false, (feed) => {
        feed.guides[2].updated = day;
    });
}

const BAD_CHECKED = {
    bad_month: 'Smarch 3, 2026',
    impossible: 'February 30, 2026',
    iso: '2026-12-03',
    future: 'December 3, 2999',
    free_text: 'last week',
};

for (const [name, day] of Object.entries(BAD_CHECKED)) {
    add('checked_' + name, false, (feed) => {
        feed.guides[PRICED].price.checked = day;
    });
}

add('checked_single_digit_day', true, (feed) => {
    feed.guides[PRICED].price.checked = 'March 5, 2026';
});

// The date on the file itself.
add('no_file_date', true, (feed) => {
    delete feed.updated;
});
add('file_date_bad', false, (feed) => {
    feed.updated = 'soon';
});
add('file_date_future', false, (feed) => {
    feed.updated = '2999-01-01';
});
add('file_date_impossible', false, (feed) => {
    feed.updated = '2026-02-30';
});

// No markup anywhere.
add('markup_title', false, (feed) => {
    feed.guides[5].title = '<script>alert(1)</script>';
});
add('markup_faq_answer', false, (feed) => {
    feed.guides[5].faq[0].answer = 'x </script> y';
});
add('markup_table_cell', false, (feed) => {
    feed.guides[TABLED].sections[1].table.rows[0][0] = '<b>S</b>';
});
add('markup_summary_gt', false, (feed) => {
    feed.guides[5].summary = 'a > b';
});

// The size of the file: 2 MB at most.
add('big_but_under_limit', true, (feed) => {
    feed.pad = 'x'.repeat(1400 * 1024);
});
add('too_big', false, (feed) => {
    feed.pad = 'x'.repeat(2 * 1024 * 1024);
});

// The file as a whole.
cases.push({ name: 'not_json', accept: false, text: 'hello' });
add('version_2', false, (feed) => {
    feed.version = 2;
});
add('too_few_guides', false, (feed) => {
    feed.removed = feed.guides.slice(0, 10).map((entry) => entry.slug);
});
