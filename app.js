
// app.js - simple dashboard behaviour
const columns = window.INVENTORY_COLUMNS || [];
const data = window.INVENTORY_DATA || [];

function buildTable(){
  const thead = $('#inventory-table thead');
  const tbody = $('#inventory-table tbody');
  thead.empty(); tbody.empty();
  if(columns.length === 0) return;
  const headerRow = $('<tr/>');
  columns.forEach(c => headerRow.append($('<th/>').text(c)));
  thead.append(headerRow);
  data.forEach((row, rIdx) => {
    const tr = $('<tr/>');
    columns.forEach(c => {
      const v = row[c] || '';
      const td = $('<td contenteditable="true"/>').text(v).attr('data-row', rIdx).attr('data-col', c);
      // save on blur
      td.on('blur', function(){
        const rr = $(this).data('row'), cc = $(this).data('col');
        data[rr][cc] = $(this).text();
      });
      tr.append(td);
    });
    tbody.append(tr);
  });
  // Init DataTable
  $('#inventory-table').DataTable({
    destroy: true,
    pageLength: 25,
    ordering: true
  });
}

function summarize(){
  // Create a simple summary: total rows, number of columns, optional low-stock if a column named 'Quantity' or 'Qty' exists
  const summary = [];
  summary.push('<strong>Rows:</strong> ' + data.length);
  summary.push('<strong>Columns:</strong> ' + columns.length);
  const qtyField = columns.find(c => /^(quantity|qty|stock|on ?hand)$/i.test(c));
  if(qtyField){
    let total = 0;
    let lowCount = 0;
    data.forEach(r => {
      const v = parseFloat((r[qtyField]||'').toString().replace(/[^0-9.-]/g,''))||0;
      total += v;
      if(v <= 5) lowCount++;
    });
    summary.push('<strong>Total ' + qtyField + ':</strong> ' + total);
    summary.push('<strong>Low stock (<=5):</strong> ' + lowCount);
  }
  $('#summary').html(summary.join(' — '));
}

function buildChart(){
  const qtyField = columns.find(c => /^(quantity|qty|stock|on ?hand)$/i.test(c));
  if(!qtyField) {
    $('#chart-stock').replaceWith('<div class="small">No quantity column detected; cannot render stock chart.</div>');
    return;
  }
  // Build top 10 items by quantity
  const items = data.map(r => ({name: r[columns[0]] || '(item)', qty: parseFloat((r[qtyField]||'').toString().replace(/[^0-9.-]/g,''))||0}));
  items.sort((a,b)=>b.qty-a.qty);
  const top = items.slice(0,10).reverse(); // small to large for horizontal chart
  const labels = top.map(t=>t.name);
  const values = top.map(t=>t.qty);
  const ctx = document.getElementById('chart-stock').getContext('2d');
  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{label: 'Quantity', data: values}]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      plugins: {legend:{display:false}}
    }
  });
}

$(document).ready(function(){
  buildTable();
  summarize();
  buildChart();

  $('#show-low-stock').on('change', function(){
    const checked = $(this).is(':checked');
    $('#inventory-table tbody tr').each(function(){
      let low = false;
      $(this).find('td').each(function(){
        const col = $(this).data('col');
        if(/^(quantity|qty|stock|on ?hand)$/i.test(col)){
          const v = parseFloat($(this).text().replace(/[^0-9.-]/g,''))||0;
          if(v <= 5) low = true;
        }
      });
      if(checked && low) $(this).css('background','#fff1f0');
      else $(this).css('background','');
    });
  });

  $('#export-xlsx').on('click', function(){
    // convert data back to sheet
    const aoa = [columns];
    data.forEach(r => {
      const row = columns.map(c => r[c]||'');
      aoa.push(row);
    });
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Inventory');
    XLSX.writeFile(wb, 'inventory-export.xlsx');
  });

  $('#export-csv').on('click', function(){
    const aoa = [columns];
    data.forEach(r => {
      const row = columns.map(c => r[c]||'');
      aoa.push(row);
    });
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'inventory-export.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  });
});
