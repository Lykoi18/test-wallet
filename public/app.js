const USER_QUERY = `
query ($name: String!) {
  user(name: $name) {
    name
    accounts {
      id currency balance available
      transactions { id accountFromId accountToId amount status createdAt }
    }
  }
}`;

const TRANSFER_MUTATION = `
mutation ($input: TransferInput!) {
  transfer(input: $input) { id }
}`;

const SIDES = ['left', 'right'];
const users = { left: null, right: null };
const $ = (id) => document.getElementById(id);

const gql = async (query, variables) => {
  const res = await fetch('/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json();

  if (body.errors) throw new Error(body.errors[0].message);

  return body.data;
};

const renderInfo = (side) => {
  const user = users[side];
  const own = new Set(user.accounts.map((a) => a.id));
  const currencyOf = new Map(user.accounts.map((a) => [a.id, a.currency]));

  const accountRows = user.accounts
    .map(
      (a) => `
    <tr><td>#${a.id}</td><td>${a.currency}</td>
    <td class="num">${a.balance}</td><td class="num">${a.available}</td></tr>`,
    )
    .join('');

  const byId = new Map();
  user.accounts
    .flatMap((a) => a.transactions)
    .forEach((t) => byId.set(t.id, t));

  const historyRows = [...byId.values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((t) => {
      const fromOwn = own.has(t.accountFromId);
      const toOwn = own.has(t.accountToId);
      const sign = fromOwn && toOwn ? '⇄' : toOwn ? '+' : '−';
      const cls = fromOwn && toOwn ? '' : toOwn ? 'in' : 'out';
      const currency = currencyOf.get(t.accountToId) ?? currencyOf.get(t.accountFromId);

      return `<tr><td>${t.createdAt.slice(0, 16).replace('T', ' ')}</td>
        <td class="num ${cls}">${sign}${t.amount}</td><td>${currency}</td>
        <td>${t.status === 'COMPLETED' ? '' : t.status}</td></tr>`;
    })
    .join('');

  $(`${side}-info`).innerHTML = `
    <table><tr><th>Account</th><th></th><th class="num">Balance</th><th class="num">Available</th></tr>${accountRows}</table>
    <div class="history"><table>${historyRows}</table></div>`;
};

const renderCurrencies = () => {
  const left = new Set(users.left.accounts.map((a) => a.currency));

  const common = [
    ...new Set(users.right.accounts.map((a) => a.currency)),
  ].filter((c) => left.has(c));

  const current = $('currency').value;
  $('currency').replaceChildren(...common.map((c) => new Option(c, c)));

  if (common.includes(current)) $('currency').value = current;
};

const renderAccounts = (side) => {
  const select = $(`${side}-account`);
  const current = select.value;

  const options = users[side].accounts
    .filter((a) => a.currency === $('currency').value)
    .map((a) => new Option(`#${a.id} · ${a.available} ${a.currency}`, a.id));

  select.replaceChildren(...options);

  if (options.some((o) => o.value === current)) select.value = current;
};

const renderControls = () => {
  renderCurrencies();
  SIDES.forEach(renderAccounts);
};

const loadSide = async (side) => {
  const data = await gql(USER_QUERY, { name: $(`${side}-user`).value });
  users[side] = data.user;
  renderInfo(side);
};

const loadBoth = async () => {
  await Promise.all(SIDES.map(loadSide));
  renderControls();
};

const setBusy = (busy) => {
  $('to-right').disabled = busy;
  $('to-left').disabled = busy;
};

const transfer = async (from, to) => {
  const fromAccountId = Number($(`${from}-account`).value);
  const toAccountId = Number($(`${to}-account`).value);
  const amount = $('amount').value;

  $('message').textContent = '';

  if (!fromAccountId || !toAccountId) {
    $('message').textContent = 'No common currency';
    return;
  }

  setBusy(true);

  try {
    await gql(TRANSFER_MUTATION, {
      input: {
        fromAccountId,
        toAccountId,
        amount,
        idempotencyKey: crypto.randomUUID(),
      },
    });

    $('message').textContent = `Sent ${amount} ${$('currency').value}`;

    await loadBoth();
  } catch (e) {
    $('message').textContent = e.message;
  } finally {
    setBusy(false);
  }
};

const start = async () => {
  const { users: list } = await gql('query { users { name } }');

  SIDES.forEach((side) => {
    $(`${side}-user`).replaceChildren(
      ...list.map((u) => new Option(u.name, u.name)),
    );
    $(`${side}-user`).addEventListener('change', loadBoth);
  });

  $('left-user').value = 'Alice';
  $('right-user').value = 'Bob';
  $('currency').addEventListener('change', () => SIDES.forEach(renderAccounts));
  $('to-right').addEventListener('click', () => transfer('left', 'right'));
  $('to-left').addEventListener('click', () => transfer('right', 'left'));

  await loadBoth();
};

start().catch((e) => {
  $('message').textContent = e.message;
});
