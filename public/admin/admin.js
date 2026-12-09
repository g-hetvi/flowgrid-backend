'use strict';

const $ = id => document.getElementById(id);

const make = (tag, txt, cls) => {
  const x = document.createElement(tag);

  if (txt !== undefined) {
    x.textContent = String(txt);
  }

  if (cls) x.className = cls;

  return x;
};

const add = (parent, ...children) => {
  parent.append(...children);
  return parent;
};

// Persistent session within the current browser tab.

const SESSION_KEY = 'flowgrid.native.admin.session.v1';

function savedToken() {
  try {
    return sessionStorage.getItem(SESSION_KEY) || null;
  } catch {
    return null;
  }
}

let token = savedToken();
let user = null;
let current = 'dashboard';
let viewVersion = 0;
let tableState = {};

function saveToken(value) {
  token = value || null;

  try {
    if (token) {
      sessionStorage.setItem(SESSION_KEY, token);
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {}
}

const sections = [
  ['dashboard', 'Dashboard'],
  ['companies', 'Courier partners'],
  ['users', 'User management'],
  ['parcels', 'Parcels'],
  ['handovers', 'Handovers'],
  ['network', 'Network overview'],
  ['analytics', 'Analytics & reports'],
  ['monitoring', 'System monitoring']
];

const prefix = '/api/admin';

function notice(message = '', kind = '') {
  const el = $('notice');

  el.textContent = message;
  el.className = message ? 'notice ' + kind : '';
}

function showLogin(message = '') {
  saveToken(null);

  $('restore-actions')?.remove();

  user = null;
  ++viewVersion;
  tableState = {};

  $('app').hidden = true;
  $('login').hidden = false;

  $('login-error').textContent = message;

  if ($('detail').open) {
    $('detail').close();
  }
}

// API requests.

async function request(
  path,
  {
    method = 'GET',
    body,
    auth = true,
    raw = false
  } = {}
) {
  const headers = {};

  const sentToken = auth ? token : null;

  if (sentToken) {
    headers.Authorization = 'Bearer ' + sentToken;
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const r = await fetch(path, {
    method,
    headers,
    body: body === undefined
      ? undefined
      : JSON.stringify(body)
  });

  if (!r.ok) {
    let msg = 'HTTP ' + r.status;

    try {
      msg = (await r.json()).error?.message || msg;
    } catch {}

    if (
      r.status === 401 &&
      sentToken &&
      sentToken === token
    ) {
      showLogin(
        'Session expired. Please sign in again.'
      );
    }

    throw Error(msg);
  }

  return raw ? r : r.json();
}

const get = path => request(prefix + path);

// Administrator login.

$('login-form').addEventListener(
  'submit',
  async e => {
    e.preventDefault();

    const form = e.currentTarget;

    const button = form.querySelector('button');

    button.disabled = true;

    $('login-error').textContent = '';

    try {
      const data = await request('/api/auth/login', {
        method: 'POST',
        auth: false,
        body: {
          email: form.email.value,
          password: form.password.value
        }
      });

      $('restore-actions')?.remove();

      saveToken(data.accessToken);

      user = data.user;

      form.password.value = '';

      if (user.role !== 'ADMIN') {
        await request('/api/auth/logout', {
          method: 'POST'
        }).catch(() => {});

        showLogin(
          'This console is restricted to platform administrators.'
        );

        return;
      }

      $('account').textContent = user.email;

      $('login').hidden = true;
      $('app').hidden = false;

      await render('dashboard');

    } catch (e) {
      $('login-error').textContent = e.message;
    } finally {
      button.disabled = false;
    }
  }
);

// Administrator logout.

$('logout').onclick = async () => {
  try {
    await request('/api/auth/logout', {
      method: 'POST'
    });

    showLogin();

  } catch (e) {
    if (token) {
      notice(
        'Could not revoke session: ' + e.message,
        'bad'
      );
    }
  }
};

$('close-detail').onclick = () => {
  $('detail').close();
};

// UI helpers.

function button(label, fn, cls) {
  const b = make('button', label, cls);

  b.type = 'button';

  b.onclick = async () => {
    b.disabled = true;

    try {
      await fn();
    } catch (e) {
      notice(e.message, 'bad');
    } finally {
      b.disabled = false;
    }
  };

  return b;
}

for (const [id, label] of sections) {
  const b = button(label, () => render(id));

  b.dataset.section = id;

  $('nav').append(b);
}

function panel(title) {
  return add(
    make('section', undefined, 'panel'),
    make('h2', title)
  );
}

function desc(txt) {
  return make('p', txt, 'section-intro');
}

function display(v) {
  if (v === null || v === undefined) {
    return '—';
  }

  if (typeof v === 'boolean') {
    return v ? 'Yes' : 'No';
  }

  if (typeof v === 'object') {
    return JSON.stringify(v);
  }

  return String(v);
}

function pill(value) {
  const s = String(value ?? '—');

  const good = [
    'ACTIVE',
    'UP',
    'ONLINE',
    'ACCEPTED',
    'DELIVERED',
    'COMPLETED'
  ];

  const bad = [
    'FAILED',
    'DOWN',
    'OFFLINE',
    'REJECTED',
    'CANCELLED',
    'INACTIVE'
  ];

  const wait = [
    'PENDING',
    'QUEUED',
    'RUNNING',
    'HANDOVER_PENDING',
    'DEGRADED'
  ];

  return make(
    'span',
    s.replaceAll('_', ' '),
    'pill ' + (
      good.includes(s)
        ? 'good'
        : bad.includes(s)
        ? 'bad'
        : wait.includes(s)
        ? 'wait'
        : ''
    )
  );
}

function metrics(data, fields) {
  const wrap = make(
    'div',
    undefined,
    'metrics'
  );

  for (const [key, label] of fields) {
    wrap.append(
      add(
        make('div', undefined, 'metric'),
        make('span', label),
        make('strong', display(data[key]))
      )
    );
  }

  return wrap;
}

function kv(obj) {
  const dl = make('dl', undefined, 'kv');

  for (const [k, v] of Object.entries(obj || {})) {
    dl.append(
      make(
        'dt',
        k.replace(/([a-z])([A-Z])/g, '$1 $2')
      ),
      make(
        'dd',
        typeof v === 'object' && v !== null
          ? JSON.stringify(v, null, 2)
          : display(v)
      )
    );
  }

  return dl;
}

function chart(title, data) {
  const p = panel(title);

  const entries = Object.entries(
    data?.byStatus || {}
  );

  if (!entries.length) {
    return add(
      p,
      make('div', 'No records yet', 'empty')
    );
  }

  for (const [k, v] of entries) {
    const pr = make('progress');

    pr.max = Math.max(1, data.total || 0);
    pr.value = v;

    pr.setAttribute('aria-label', k);

    p.append(
      add(
        make('div', undefined, 'bar-row'),
        make('span', k.replaceAll('_', ' ')),
        add(
          make('div', undefined, 'track'),
          pr
        ),
        make('span', v)
      )
    );
  }

  return p;
}

function table(rows, fields, actions) {
  if (!rows.length) {
    return make(
      'div',
      'No records found.',
      'empty'
    );
  }

  const t = make('table');

  const h = make('tr');

  const body = make('tbody');

  for (const [, label] of fields) {
    h.append(make('th', label));
  }

  if (actions) {
    h.append(make('th', 'Actions'));
  }

  t.append(
    add(make('thead'), h)
  );

  for (const row of rows) {
    const tr = make('tr');

    for (const [key] of fields) {
      const td = make('td');

      if (
        key === 'status' ||
        key === 'state'
      ) {
        td.append(pill(row[key]));
      } else {
        td.textContent = display(row[key]);
      }

      tr.append(td);
    }

    if (actions) {
      tr.append(
        add(
          make('td', undefined, 'actions'),
          ...actions(row)
        )
      );
    }

    body.append(tr);
  }

  return add(
    make('div', undefined, 'table-wrap'),
    add(t, body)
  );
}

// Table configurations.

const fields = {
  companies: [
    ['name', 'Company'],
    ['email', 'Email'],
    ['contactPerson', 'Contact'],
    ['status', 'Status']
  ],

  users: [
    ['name', 'Name'],
    ['email', 'Email'],
    ['role', 'Role'],
    ['active', 'Active']
  ],

  parcels: [
    ['trackingNumber', 'Tracking'],
    ['name', 'Parcel'],
    ['origin', 'From'],
    ['destination', 'To'],
    ['status', 'Status']
  ],

  handovers: [
    ['trackingNumber', 'Tracking'],
    ['origin', 'From'],
    ['destination', 'To'],
    ['status', 'Status']
  ],

  activities: [
    ['type', 'Type'],
    ['message', 'Activity'],
    ['createdAt', 'Date']
  ],

  capacities: [
    ['companyName', 'Company'],
    ['origin', 'From'],
    ['destination', 'To'],
    ['availableSlots', 'Available'],
    ['totalSlots', 'Total'],
    ['startAt', 'Departure']
  ],

  jobs: [
    ['id', 'Job ID'],
    ['type', 'Type'],
    ['status', 'Status'],
    ['attempt', 'Attempt'],
    ['updatedAt', 'Updated']
  ],

  workers: [
    ['id', 'Worker ID'],
    ['type', 'Type'],
    ['status', 'Status'],
    ['heartbeatAt', 'Heartbeat']
  ],

  queues: [
    ['name', 'Queue'],
    ['messages', 'Messages'],
    ['ready', 'Ready'],
    ['unacknowledged', 'Unacked'],
    ['consumers', 'Consumers'],
    ['state', 'State']
  ]
};

// Record details.

async function detail(title, path) {
  const data = await get(path);

  $('detail-title').textContent = title;

  $('detail-content').replaceChildren(
    kv(data)
  );

  if (!$('detail').open) {
    $('detail').showModal();
  }
}

function detailsAction(group, row) {
  return button(
    'Details',
    () => detail(
      group + ' details',
      `/${group}/${encodeURIComponent(row.id)}`
    )
  );
}

// API mutations.

async function mutate(
  path,
  method,
  body,
  message
) {
  if (!window.confirm(message + '?')) {
    return;
  }

  await request(prefix + path, {
    method,
    body
  });

  await render(current, true);

  notice(
    message + ' — completed.',
    'good'
  );
}

function actions(group, row) {
  let buttons = [
    detailsAction(group, row)
  ];

  const id = encodeURIComponent(row.id);

  if (group === 'companies') {

    if (row.status === 'PENDING') {
      buttons.push(
        button(
          'Approve',
          () => mutate(
            `/companies/${id}/approve`,
            'PATCH',
            undefined,
            'Approve company'
          ),
          'primary'
        ),

        button(
          'Reject',
          () => mutate(
            `/companies/${id}/reject`,
            'PATCH',
            undefined,
            'Reject company'
          ),
          'danger'
        )
      );
    }

    if (
      ['ACTIVE', 'INACTIVE'].includes(row.status)
    ) {
      buttons.push(
        button(
          row.status === 'ACTIVE'
            ? 'Deactivate'
            : 'Activate',

          () => mutate(
            `/companies/${id}/status`,
            'PATCH',
            {
              status: row.status === 'ACTIVE'
                ? 'INACTIVE'
                : 'ACTIVE'
            },
            'Change company status'
          )
        )
      );
    }
  }

  if (
    group === 'users' &&
    row.id !== user.id
  ) {
    buttons.push(
      button(
        row.active ? 'Deactivate' : 'Activate',

        () => mutate(
          `/users/${id}/status`,
          'PATCH',
          {
            active: !row.active
          },
          'Change user status'
        )
      ),

      button(
        row.role === 'ADMIN'
          ? 'Make company user'
          : 'Make admin',

        () => mutate(
          `/users/${id}/role`,
          'PATCH',
          {
            role: row.role === 'ADMIN'
              ? 'COMPANY'
              : 'ADMIN'
          },
          'Change user role'
        )
      )
    );
  }

  return buttons;
}

// Searchable and paginated lists.

function listPanel(
  title,
  path,
  cols,
  {
    key = path,
    filters = [],
    search = true,
    rowActions,
    page = true
  } = {}
) {
  const p = panel(title);

  const state = tableState[key] ??= {
    page: 0,
    search: '',
    filter: {}
  };

  const toolbar = make(
    'div',
    undefined,
    'toolbar'
  );

  const searchInput = make('input');

  searchInput.placeholder = 'Search records';

  searchInput.setAttribute(
    'aria-label',
    'Search records'
  );

  searchInput.value = state.search;

  if (search) {
    toolbar.append(searchInput);
  }

  const controls = [];

  for (const [param, options] of filters) {
    const s = make('select');

    s.setAttribute('aria-label', param);

    for (const [value, label] of options) {
      const o = make('option', label);

      o.value = value;

      s.append(o);
    }

    s.value = state.filter[param] || '';

    controls.push([param, s]);

    toolbar.append(s);
  }

  const results = make('div');

  let seq = 0;

  async function load(reset = false) {
    if (reset) {
      state.page = 0;

      state.search = searchInput.value.trim();

      for (const [param, s] of controls) {
        state.filter[param] = s.value;
      }
    }

    const n = ++seq;

    const params = new URLSearchParams();

    if (page) {
      params.set('page', String(state.page));
      params.set('size', '20');
    }

    if (search && state.search) {
      params.set('search', state.search);
    }

    for (
      const [k, v] of Object.entries(state.filter)
    ) {
      if (v) {
        params.set(k, v);
      }
    }

    results.replaceChildren(
      make('p', 'Loading…', 'empty')
    );

    try {
      const data = await get(
        path + (
          params.size
            ? '?' + params
            : ''
        )
      );

      if (n !== seq) return;

      results.replaceChildren(
        table(
          data.items || [],
          cols,
          rowActions
        )
      );

      if (page) {
        const prev = button(
          'Previous',
          () => {
            state.page--;
            return load();
          }
        );

        prev.disabled = state.page === 0;

        const next = button(
          'Next',
          () => {
            state.page++;
            return load();
          }
        );

        next.disabled =
          (state.page + 1) * 20 >= data.total;

        results.append(
          add(
            make(
              'div',
              undefined,
              'pagination'
            ),

            make(
              'span',
              `${data.total} records · page ${state.page + 1}`
            ),

            add(
              make('div'),
              prev,
              next
            )
          )
        );
      }

    } catch (e) {
      if (n === seq) {
        results.replaceChildren(
          make('p', e.message, 'error')
        );
      }
    }
  }

  if (search || filters.length) {
    toolbar.append(
      button(
        'Apply',
        () => load(true),
        'primary'
      )
    );
  }

  toolbar.append(
    button('Refresh', () => load())
  );

  searchInput.addEventListener(
    'keydown',
    e => {
      if (e.key === 'Enter') {
        void load(true);
      }
    }
  );

  p.append(toolbar, results);

  void load();

  return p;
}

const statuses = (...values) => [
  [
    'status',
    [
      ['', 'All statuses'],

      ...values.map(v => [
        v,
        v.replaceAll('_', ' ')
      ])
    ]
  ]
];

// Admin dashboard.

async function dashboard(root) {
  const [data, ps, cs] = await Promise.all([
    get('/dashboard'),
    get('/dashboard/parcel-statistics'),
    get('/dashboard/company-statistics')
  ]);

  root.append(
    desc(
      'Live platform-wide statistics from MongoDB.'
    ),

    metrics(data, [
      ['totalCompanies', 'Courier companies'],
      ['totalParcels', 'Total parcels'],
      ['activeDeliveries', 'Active deliveries'],
      ['completedDeliveries', 'Delivered'],
      ['pendingHandovers', 'Pending handovers'],
      ['availableCapacity', 'Available slots']
    ]),

    add(
      make('div', undefined, 'columns'),
      chart('Parcel status', ps),
      chart('Company status', cs)
    ),

    listPanel(
      'Recent platform activity',
      '/dashboard/recent-activities',
      fields.activities,
      {
        search: true
      }
    )
  );
}

// Courier company management.

function companies(root) {
  root.append(
    desc(
      'Approve new courier registrations and manage network membership.'
    ),

    listPanel(
      'Registered companies',
      '/companies',
      fields.companies,
      {
        filters: statuses(
          'PENDING',
          'ACTIVE',
          'INACTIVE',
          'REJECTED'
        ),

        rowActions: r =>
          actions('companies', r)
      }
    )
  );
}

// User management.

function users(root) {
  root.append(
    desc(
      'Manage user roles and account activation. Your own account cannot be changed here.'
    ),

    listPanel(
      'Platform users',
      '/users',
      fields.users,
      {
        filters: [
          [
            'role',
            [
              ['', 'All roles'],
              ['COMPANY', 'Courier company'],
              ['ADMIN', 'Admin']
            ]
          ],

          [
            'active',
            [
              ['', 'Any status'],
              ['true', 'Active'],
              ['false', 'Inactive']
            ]
          ]
        ],

        rowActions: r =>
          actions('users', r)
      }
    )
  );
}

// Parcel and handover monitoring.

async function monitorRecords(root, group) {
  const isParcel = group === 'parcels';

  const data = await get(
    '/' + group + '/statistics'
  );

  root.append(
    desc(
      isParcel
        ? 'Read-only platform-wide parcel and tracking oversight.'
        : 'Read-only oversight. Only the receiving courier can approve or reject a handover.'
    ),

    chart('Status breakdown', data),

    listPanel(
      isParcel ? 'All parcels' : 'All handovers',

      '/' + group,

      fields[group],

      {
        filters: isParcel
          ? statuses(
              'CREATED',
              'MATCHING',
              'HANDOVER_PENDING',
              'ASSIGNED',
              'IN_TRANSIT',
              'DELIVERED',
              'CANCELLED'
            )
          : statuses(
              'PENDING',
              'ACCEPTED',
              'REJECTED',
              'CANCELLED'
            ),

        rowActions: r =>
          actions(group, r)
      }
    )
  );
}

// Tab navigation.

function tabs(root, items, renderTab) {
  const bar = make(
    'div',
    undefined,
    'tabs'
  );

  const slot = make('div');

  let version = 0;

  function select(i) {
    const v = ++version;

    for (
      const [j, b] of [...bar.children].entries()
    ) {
      b.classList.toggle(
        'active',
        i === j
      );
    }

    const target = make('div');

    slot.replaceChildren(target);

    Promise.resolve(
      renderTab(items[i][0], target)
    ).catch(e => {
      if (v === version) {
        target.replaceChildren(
          make('p', e.message, 'error')
        );
      }
    });
  }

  items.forEach(([, label], i) => {
    bar.append(
      button(label, () => select(i))
    );
  });

  root.append(bar, slot);

  select(0);
}

// Network overview.

function network(root) {
  root.append(
    desc(
      'Network addresses and route-derived hubs and zones. No fabricated GPS coordinates.'
    )
  );

  tabs(
    root,

    [
      ['companies', 'Companies'],
      ['hubs', 'Hubs'],
      ['zones', 'Zones'],
      ['capacities', 'Capacity']
    ],

    (tab, target) => {
      const specs = {
        companies: [
          [
            ['name', 'Company'],
            ['address', 'Address'],
            ['status', 'Status']
          ],
          true
        ],

        hubs: [
          [
            ['name', 'Hub'],
            ['routeOccurrences', 'Route occurrences']
          ],
          false
        ],

        zones: [
          [
            ['name', 'Zone'],
            ['routes', 'Routes'],
            ['availableSlots', 'Available slots']
          ],
          false
        ],

        capacities: [
          fields.capacities,
          true
        ]
      };

      const [cols, paginated] = specs[tab];

      target.append(
        listPanel(
          'Network ' + tab,
          '/network/' + tab,
          cols,
          {
            search: paginated,
            page: paginated
          }
        )
      );
    }
  );
}

// Analytics and CSV reports.

async function analytics(root) {
  root.append(
    desc(
      'Delivery performance, company activity, capacity utilization and CSV exports.'
    )
  );

  const [
    overall,
    deliveries,
    companies,
    capacity
  ] = await Promise.all(
    [
      '/analytics',
      '/analytics/deliveries',
      '/analytics/companies',
      '/analytics/capacity'
    ].map(get)
  );

  root.append(
    metrics(deliveries, [
      ['completed', 'Completed deliveries'],
      ['onTimePercent', 'On-time %'],
      ['late', 'Late deliveries'],
      [
        'averageDeliveryHours',
        'Average delivery hours'
      ]
    ]),

    add(
      make('div', undefined, 'columns'),

      add(
        panel('Capacity utilization'),
        kv(capacity)
      ),

      add(
        panel('Overview'),
        kv(overall.overview || {})
      )
    ),

    add(
      panel('Company performance'),

      table(
        companies.items || [],

        [
          ['name', 'Company'],
          ['status', 'Status'],
          ['totalParcels', 'Parcels'],
          ['delivered', 'Delivered'],
          [
            'activeCapacitySlots',
            'Available slots'
          ]
        ]
      )
    )
  );

  const report = panel('Export CSV report');

  const s = make('select');

  s.setAttribute(
    'aria-label',
    'Report type'
  );

  for (
    const v of [
      'parcels',
      'companies',
      'handovers',
      'capacities'
    ]
  ) {
    const o = make('option', v);

    o.value = v;

    s.append(o);
  }

  report.append(
    add(
      make('div', undefined, 'toolbar'),

      s,

      button(
        'Download report',

        async () => {
          const r = await request(
            prefix +
            '/reports/export?type=' +
            s.value,

            {
              raw: true
            }
          );

          const url = URL.createObjectURL(
            await r.blob()
          );

          const a = make('a');

          a.href = url;

          a.download =
            'flowgrid-' + s.value + '.csv';

          a.click();

          setTimeout(
            () => URL.revokeObjectURL(url),
            2000
          );
        },

        'primary'
      )
    )
  );

  root.append(report);
}

// System monitoring.

async function monitoring(root) {
  root.append(
    desc(
      'Real MongoDB, RabbitMQ and background worker health. Failed matching jobs can be retried.'
    )
  );

  const health = await get(
    '/monitoring/health'
  );

  root.append(
    add(
      panel('System health'),

      pill(health.status),

      metrics(
        health.services,
        [
          ['database', 'MongoDB'],
          ['rabbitmq', 'RabbitMQ'],
          ['worker', 'Worker']
        ]
      ),

      button(
        'Refresh health',
        () => render('monitoring'),
        ''
      )
    )
  );

  tabs(
    root,

    [
      ['workers', 'Workers'],
      ['queues', 'Queues'],
      ['jobs', 'All jobs'],
      ['jobs/failed', 'Failed jobs']
    ],

    (tab, target) => {
      const simple = [
        'workers',
        'queues'
      ].includes(tab);

      target.append(
        listPanel(
          tab.replace('/', ' · '),

          '/monitoring/' + tab,

          fields[simple ? tab : 'jobs'],

          {
            search: !simple,

            page: !simple,

            rowActions: simple
              ? undefined
              : r => [
                  button(
                    'Details',

                    () => {
                      $('detail-title').textContent =
                        'Job details';

                      $('detail-content')
                        .replaceChildren(kv(r));

                      $('detail').showModal();
                    }
                  ),

                  ...(
                    r.status === 'FAILED'

                      ? [
                          button(
                            'Retry',

                            () => mutate(
                              '/monitoring/jobs/' +
                              encodeURIComponent(r.id) +
                              '/retry',

                              'POST',

                              undefined,

                              'Retry failed job'
                            ),

                            'primary'
                          )
                        ]

                      : []
                  )
                ]
          }
        )
      );
    }
  );
}

// Admin views.

const views = {
  dashboard,

  companies,

  users,

  parcels: r =>
    monitorRecords(r, 'parcels'),

  handovers: r =>
    monitorRecords(r, 'handovers'),

  network,

  analytics,

  monitoring
};

// Render selected page.

async function render(id, keepState = false) {
  if (!token) return;

  current = id;

  if (!keepState) {
    tableState = {};
  }

  const ver = ++viewVersion;

  $('page-title').textContent =
    sections.find(x => x[0] === id)[1];

  for (const b of $('nav').children) {
    b.classList.toggle(
      'active',
      b.dataset.section === id
    );
  }

  notice();

  const root = make('div');

  $('content').replaceChildren(
    make('p', 'Loading…', 'muted')
  );

  try {
    await views[id](root);

    if (ver === viewVersion) {
      $('content').replaceChildren(root);
    }

  } catch (e) {
    if (ver === viewVersion) {
      $('content').replaceChildren(
        make('p', e.message, 'error'),

        button(
          'Try again',
          () => render(id)
        )
      );
    }
  }
}

// Restore the administrator session after refresh.
// Temporary backend failures do not remove the token.

async function restoreAdmin() {
  if (!token) return;

  const form = $('login-form');

  const submit = form.querySelector('button');

  submit.disabled = true;

  $('login-error').textContent =
    'Checking saved session…';

  const old = $('restore-actions');

  if (old) old.remove();

  try {
    const me = await request('/api/auth/me');

    if (me.user?.role !== 'ADMIN') {
      showLogin(
        'This console is restricted to platform administrators.'
      );

      return;
    }

    user = me.user;

    $('account').textContent = user.email;

    $('login').hidden = true;

    $('app').hidden = false;

    await render('dashboard');

  } catch (e) {
    if (!token) return;

    $('login-error').textContent =
      'Could not restore session: ' + e.message;

    const actions = make('div');

    actions.id = 'restore-actions';

    actions.append(
      button(
        'Retry connection',
        restoreAdmin
      ),

      button(
        'Return to sign in',

        () => {
          actions.remove();
          showLogin();
        }
      )
    );

    $('login-error').after(actions);

  } finally {
    submit.disabled = false;
  }
}

void restoreAdmin();