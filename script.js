
        let nfeData = null;
        let products = [];
        let selectedProducts = new Set();

        // Upload handlers
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('xmlFileInput');

        uploadArea.addEventListener('click', () => fileInput.click());

        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            const files = e.dataTransfer.files;
            if (files.length > 0 && files[0].name.endsWith('.xml')) {
                handleXMLFile(files[0]);
            } else {
                showNotification('Por favor, selecione um arquivo XML válido!', 'danger');
            }
        });

        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                handleXMLFile(e.target.files[0]);
            }
        });

        // Parse XML NFe
        function handleXMLFile(file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const parser = new DOMParser();
                    const xmlDoc = parser.parseFromString(e.target.result, 'text/xml');
                    
                    // Check for parsing errors
                    const parserError = xmlDoc.querySelector('parsererror');
                    if (parserError) {
                        throw new Error('Erro ao fazer parse do XML');
                    }

                    parseNFe(xmlDoc);
                    showNotification('NFe importada com sucesso!', 'success');
                } catch (error) {
                    console.error('Erro ao processar XML:', error);
                    showNotification('Erro ao processar arquivo XML! Verifique se é uma NFe válida.', 'danger');
                }
            };
            reader.readAsText(file);
        }

        function parseNFe(xmlDoc) {
            // Extract NFe info
            const ide = xmlDoc.querySelector('ide');
            const emit = xmlDoc.querySelector('emit');
            const total = xmlDoc.querySelector('ICMSTot');

            nfeData = {
                numero: getXMLValue(ide, 'nNF'),
                serie: getXMLValue(ide, 'serie'),
                dataEmissao: formatDate(getXMLValue(ide, 'dhEmi')),
                emitente: getXMLValue(emit, 'xNome'),
                cnpj: formatCNPJ(getXMLValue(emit, 'CNPJ')),
                valorTotal: parseFloat(getXMLValue(total, 'vNF') || 0)
            };

            // Display NFe info
            document.getElementById('nfeNumero').textContent = nfeData.numero;
            document.getElementById('nfeSerie').textContent = nfeData.serie;
            document.getElementById('nfeData').textContent = nfeData.dataEmissao;
            document.getElementById('nfeEmitente').textContent = nfeData.emitente;
            document.getElementById('nfeCNPJ').textContent = nfeData.cnpj;
            document.getElementById('nfeTotal').textContent = formatCurrency(nfeData.valorTotal);

            // Extract products
            const detElements = xmlDoc.querySelectorAll('det');
            products = [];

            detElements.forEach((det, index) => {
                const prod = det.querySelector('prod');
                const ean = getXMLValue(prod, 'cEAN');
                const product = {
                    index: index + 1,
                    codigo: getXMLValue(prod, 'cProd'),
                    ean: ean || generateEAN13(),
                    nome: getXMLValue(prod, 'xProd'),
                    ncm: getXMLValue(prod, 'NCM'),
                    cfop: getXMLValue(prod, 'CFOP'),
                    unidade: getXMLValue(prod, 'uCom'),
                    quantidade: parseFloat(getXMLValue(prod, 'qCom') || 0),
                    valorUnitario: parseFloat(getXMLValue(prod, 'vUnCom') || 0),
                    valorTotal: parseFloat(getXMLValue(prod, 'vProd') || 0),
                    precoVenda: 0,
                    markup: 0,
                    margem: 0,
                    lucro: 0,
                    labelQuantity: 1
                };
                products.push(product);
            });

            // Show products section
            document.getElementById('uploadCard').style.display = 'none';
            document.getElementById('nfeInfoSection').style.display = 'block';

            renderProducts();
            updateProgress();
        }

        function getXMLValue(parent, tagName) {
            if (!parent) return '';
            const element = parent.querySelector(tagName);
            return element ? element.textContent : '';
        }

        // Gerar EAN-13 válido
        function generateEAN13() {
            // Gerar 12 dígitos aleatórios
            let code = '789'; // Prefixo brasileiro comum
            for (let i = 0; i < 9; i++) {
                code += Math.floor(Math.random() * 10);
            }
            
            // Calcular dígito verificador
            const checkDigit = calculateEAN13CheckDigit(code);
            return code + checkDigit;
        }

        function calculateEAN13CheckDigit(code) {
            let sum = 0;
            for (let i = 0; i < 12; i++) {
                const digit = parseInt(code[i]);
                sum += (i % 2 === 0) ? digit : digit * 3;
            }
            const checkDigit = (10 - (sum % 10)) % 10;
            return checkDigit.toString();
        }

        function validateEAN13(ean) {
            if (!ean || ean.length !== 13) return false;
            const code = ean.substring(0, 12);
            const checkDigit = ean[12];
            return checkDigit === calculateEAN13CheckDigit(code);
        }

        function toggleSelectAll() {
            const selectAll = document.getElementById('selectAll');
            const checkboxes = document.querySelectorAll('.product-checkbox');
            checkboxes.forEach(cb => {
                cb.checked = selectAll.checked;
                if (selectAll.checked) {
                    selectedProducts.add(parseInt(cb.dataset.index));
                } else {
                    selectedProducts.delete(parseInt(cb.dataset.index));
                }
            });
        }

        function toggleProductSelection(index) {
            if (selectedProducts.has(index)) {
                selectedProducts.delete(index);
            } else {
                selectedProducts.add(index);
            }
        }

        function renderProducts() {
            const tbody = document.getElementById('productsTableBody');
            tbody.innerHTML = '';

            products.forEach((product, index) => {
                const row = document.createElement('tr');
                if (product.precoVenda > 0) {
                    row.classList.add('completed');
                }

                const eanDisplay = product.ean ? 
                    `<span class="tag ${validateEAN13(product.ean) ? 'is-success' : 'is-warning'}">
                        ${product.ean}
                    </span>` : 
                    '<span class="tag is-light">Sem EAN</span>';

                row.innerHTML = `
                    <td class="has-text-centered">
                        <input type="checkbox" class="product-checkbox" data-index="${index}" 
                               onchange="toggleProductSelection(${index})" 
                               ${selectedProducts.has(index) ? 'checked' : ''}>
                    </td>
                    <td><strong>${product.index}</strong></td>
                    <td><span class="code-badge">${product.codigo}</span></td>
                    <td>
                        <div><strong>${product.nome}</strong></div>
                        <div class="is-size-7 has-text-grey">
                            NCM: ${product.ncm || 'N/A'}
                        </div>
                    </td>
                    <td class="has-text-centered">${eanDisplay}</td>
                    <td class="has-text-centered">
                        <span class="tag is-info">${product.quantidade} ${product.unidade}</span>
                    </td>
                    <td class="has-text-right">
                        <strong>${formatCurrency(product.valorUnitario)}</strong>
                    </td>
                    <td class="has-text-right">
                        <strong>${formatCurrency(product.valorTotal)}</strong>
                    </td>
                    <td>
                        <input 
                            type="number" 
                            step="0.01" 
                            min="0"
                            class="product-input ${product.precoVenda > 0 ? 'filled' : ''}" 
                            value="${product.precoVenda || ''}"
                            placeholder="Digite o preço"
                            onchange="updateProduct(${index}, this.value)"
                            onfocus="this.select()"
                        >
                    </td>
                    <td class="has-text-centered">
                        ${product.precoVenda > 0 ? 
                            `<span class="calc-badge ${product.markup > 0 ? 'positive' : 'negative'}">
                                ${product.markup.toFixed(2)}%
                            </span>` : 
                            '<span class="has-text-grey">-</span>'
                        }
                    </td>
                    <td class="has-text-centered">
                        ${product.precoVenda > 0 ? 
                            `<span class="calc-badge ${product.margem > 0 ? 'positive' : 'negative'}">
                                ${product.margem.toFixed(2)}%
                            </span>` : 
                            '<span class="has-text-grey">-</span>'
                        }
                    </td>
                    <td class="has-text-right">
                        ${product.precoVenda > 0 ? 
                            `<strong class="${product.lucro > 0 ? 'has-text-success' : 'has-text-danger'}">
                                ${formatCurrency(product.lucro)}
                            </strong>` : 
                            '<span class="has-text-grey">-</span>'
                        }
                    </td>
                `;

                tbody.appendChild(row);
            });

            updateSummary();
        }

        function updateProduct(index, precoVenda) {
            const product = products[index];
            product.precoVenda = parseFloat(precoVenda) || 0;

            if (product.precoVenda > 0) {
                // Markup = ((Preço Venda - Custo) / Custo) * 100
                product.markup = ((product.precoVenda - product.valorUnitario) / product.valorUnitario) * 100;
                
                // Margem = ((Preço Venda - Custo) / Preço Venda) * 100
                product.margem = ((product.precoVenda - product.valorUnitario) / product.precoVenda) * 100;
                
                // Lucro = Preço Venda - Custo
                product.lucro = product.precoVenda - product.valorUnitario;
            } else {
                product.markup = 0;
                product.margem = 0;
                product.lucro = 0;
            }

            renderProducts();
            updateProgress();
        }

        function updateProgress() {
            const total = products.length;
            const filled = products.filter(p => p.precoVenda > 0).length;
            const percentage = total > 0 ? (filled / total) * 100 : 0;

            document.getElementById('progressText').textContent = `${filled} de ${total} produtos`;
            document.getElementById('progressBar').style.width = percentage + '%';
            document.getElementById('progressBar').textContent = percentage.toFixed(0) + '%';
        }

        function updateSummary() {
            const totalProducts = products.length;
            const totalCost = products.reduce((sum, p) => sum + p.valorTotal, 0);
            const totalRevenue = products.reduce((sum, p) => sum + (p.precoVenda * p.quantidade), 0);
            const totalProfit = totalRevenue - totalCost;
            
            const productsWithPrice = products.filter(p => p.precoVenda > 0);
            const avgMargin = productsWithPrice.length > 0 
                ? productsWithPrice.reduce((sum, p) => sum + p.margem, 0) / productsWithPrice.length 
                : 0;
            const avgMarkup = productsWithPrice.length > 0 
                ? productsWithPrice.reduce((sum, p) => sum + p.markup, 0) / productsWithPrice.length 
                : 0;

            document.getElementById('summaryTotalProducts').textContent = totalProducts;
            document.getElementById('summaryTotalCost').textContent = formatCurrency(totalCost);
            document.getElementById('summaryTotalRevenue').textContent = formatCurrency(totalRevenue);
            document.getElementById('summaryTotalProfit').textContent = formatCurrency(totalProfit);
            document.getElementById('summaryAvgMargin').textContent = avgMargin.toFixed(2) + '%';
            document.getElementById('summaryAvgMarkup').textContent = avgMarkup.toFixed(2) + '%';
        }

        function applyMarkupToAll() {
            const markup = prompt('Digite o percentual de markup a ser aplicado a todos os produtos (ex: 30 para 30%):');
            if (markup === null) return;

            const markupValue = parseFloat(markup);
            if (isNaN(markupValue) || markupValue < 0) {
                showNotification('Valor de markup inválido!', 'danger');
                return;
            }

            products.forEach((product, index) => {
                // Preço Venda = Custo * (1 + Markup/100)
                const precoVenda = product.valorUnitario * (1 + markupValue / 100);
                updateProduct(index, precoVenda.toFixed(2));
            });

            showNotification(`Markup de ${markupValue}% aplicado a todos os produtos!`, 'success');
        }

        // Funções de Etiquetas
        function openLabelModal() {
            if (products.length === 0) {
                showNotification('Não há produtos para imprimir etiquetas!', 'warning');
                return;
            }

            const productsWithoutPrice = products.filter(p => p.precoVenda === 0);
            if (productsWithoutPrice.length > 0) {
                showNotification('Alguns produtos não têm preço de venda definido!', 'warning');
            }

            renderLabelConfig();
            document.getElementById('labelModal').classList.add('is-active');
        }

        function closeLabelModal() {
            document.getElementById('labelModal').classList.remove('is-active');
        }

        function toggleSelectAllLabels() {
            const selectAll = document.getElementById('selectAllLabels');
            const checkboxes = document.querySelectorAll('.label-product-checkbox');
            
            checkboxes.forEach(cb => {
                cb.checked = selectAll.checked;
                const index = parseInt(cb.dataset.index);
                const item = document.getElementById(`labelItem${index}`);
                
                if (selectAll.checked) {
                    item.classList.add('selected');
                } else {
                    item.classList.remove('selected');
                }
            });
        }

        function renderLabelConfig() {
            const list = document.getElementById('labelConfigList');
            list.innerHTML = '';

            products.forEach((product, index) => {
                const item = document.createElement('div');
                item.className = 'label-config-item';
                item.id = `labelItem${index}`;
                
                const isSelected = selectedProducts.has(index);
                if (isSelected) {
                    item.classList.add('selected');
                }

                const eanValid = validateEAN13(product.ean);
                const eanBadge = product.ean ? 
                    `<span class="tag ${eanValid ? 'is-success' : 'is-warning'} is-light">
                        <i class="fas fa-barcode"></i> ${product.ean}
                    </span>` : 
                    '<span class="tag is-light">Sem EAN</span>';

                const priceDisplay = product.precoVenda > 0 ? 
                    formatCurrency(product.precoVenda) : 
                    '<span class="has-text-danger">Sem preço</span>';

                item.innerHTML = `
                    <div class="level is-mobile">
                        <div class="level-left">
                            <div class="level-item">
                                <label class="checkbox checkbox-label">
                                    <input type="checkbox" class="label-product-checkbox" 
                                           data-index="${index}" 
                                           onchange="toggleLabelSelection(${index})"
                                           ${isSelected ? 'checked' : ''}>
                                </label>
                            </div>
                            <div class="level-item">
                                <div>
                                    <p class="is-size-6"><strong>${product.nome}</strong></p>
                                    <p class="is-size-7 has-text-grey">
                                        Código: ${product.codigo} | ${eanBadge} | Preço: ${priceDisplay}
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div class="level-right">
                            <div class="level-item">
                                <div class="field has-addons">
                                    <p class="control">
                                        <button class="button is-small" onclick="decrementLabel(${index})">
                                            <i class="fas fa-minus"></i>
                                        </button>
                                    </p>
                                    <p class="control">
                                        <input type="number" 
                                               class="input is-small quantity-input" 
                                               id="labelQty${index}"
                                               value="${product.labelQuantity}" 
                                               min="1" 
                                               max="999"
                                               onchange="updateLabelQuantity(${index}, this.value)">
                                    </p>
                                    <p class="control">
                                        <button class="button is-small" onclick="incrementLabel(${index})">
                                            <i class="fas fa-plus"></i>
                                        </button>
                                    </p>
                                    <p class="control">
                                        <span class="button is-small is-static">etiquetas</span>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                `;

                list.appendChild(item);
            });
        }

        function toggleLabelSelection(index) {
            const checkbox = document.querySelector(`.label-product-checkbox[data-index="${index}"]`);
            const item = document.getElementById(`labelItem${index}`);
            
            if (checkbox.checked) {
                item.classList.add('selected');
            } else {
                item.classList.remove('selected');
            }
        }

        function updateLabelQuantity(index, quantity) {
            const qty = parseInt(quantity) || 1;
            products[index].labelQuantity = Math.max(1, Math.min(999, qty));
            document.getElementById(`labelQty${index}`).value = products[index].labelQuantity;
        }

        function incrementLabel(index) {
            const input = document.getElementById(`labelQty${index}`);
            const newValue = Math.min(999, parseInt(input.value) + 1);
            input.value = newValue;
            updateLabelQuantity(index, newValue);
        }

        function decrementLabel(index) {
            const input = document.getElementById(`labelQty${index}`);
            const newValue = Math.max(1, parseInt(input.value) - 1);
            input.value = newValue;
            updateLabelQuantity(index, newValue);
        }

        function generateLabels() {
            const selectedCheckboxes = document.querySelectorAll('.label-product-checkbox:checked');
            
            if (selectedCheckboxes.length === 0) {
                showNotification('Selecione pelo menos um produto para imprimir!', 'warning');
                return;
            }

            const labelsToGenerate = [];
            selectedCheckboxes.forEach(cb => {
                const index = parseInt(cb.dataset.index);
                const product = products[index];
                
                if (!product.ean || !validateEAN13(product.ean)) {
                    showNotification(`Produto "${product.nome}" não possui EAN-13 válido!`, 'warning');
                    return;
                }

                if (product.precoVenda === 0) {
                    showNotification(`Produto "${product.nome}" não possui preço de venda!`, 'warning');
                    return;
                }

                for (let i = 0; i < product.labelQuantity; i++) {
                    labelsToGenerate.push(product);
                }
            });

            if (labelsToGenerate.length === 0) {
                showNotification('Nenhuma etiqueta válida para imprimir!', 'danger');
                return;
            }

            createPrintableLabels(labelsToGenerate);
            closeLabelModal();
        }

        function createPrintableLabels(labels) {
            const printArea = document.getElementById('printArea');
            printArea.innerHTML = '';

            let currentSheet = null;
            let currentGrid = null;
            let labelCount = 0;

            labels.forEach((product, index) => {
                // Criar nova página a cada 21 etiquetas (3x7)
                if (labelCount % 21 === 0) {
                    currentSheet = document.createElement('div');
                    currentSheet.className = 'label-sheet';
                    
                    currentGrid = document.createElement('div');
                    currentGrid.className = 'label-grid';
                    
                    currentSheet.appendChild(currentGrid);
                    printArea.appendChild(currentSheet);
                }

                const labelItem = document.createElement('div');
                labelItem.className = 'label-item';
                labelItem.id = `label-${index}`;

                // Nome do produto
                const productName = document.createElement('div');
                productName.className = 'product-name';
                productName.textContent = product.nome.substring(0, 60); // Limitar tamanho
                labelItem.appendChild(productName);

                // Container do código de barras
                const barcodeContainer = document.createElement('div');
                barcodeContainer.className = 'barcode-container';
                
                const barcodeSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                barcodeSvg.id = `barcode-${index}`;
                barcodeContainer.appendChild(barcodeSvg);
                
                labelItem.appendChild(barcodeContainer);

                // Código EAN
                const eanCode = document.createElement('div');
                eanCode.className = 'ean-code';
                eanCode.textContent = product.ean;
                labelItem.appendChild(eanCode);

                // Preço
                const price = document.createElement('div');
                price.className = 'price';
                price.textContent = formatCurrency(product.precoVenda);
                labelItem.appendChild(price);

                currentGrid.appendChild(labelItem);
                labelCount++;

                // Gerar código de barras após adicionar ao DOM
                setTimeout(() => {
                    try {
                        JsBarcode(`#barcode-${index}`, product.ean, {
                            format: 'EAN13',
                            width: 2,
                            height: 50,
                            displayValue: false,
                            margin: 0
                        });
                    } catch (error) {
                        console.error('Erro ao gerar código de barras:', error);
                        showNotification(`Erro ao gerar código de barras para ${product.nome}`, 'danger');
                    }
                }, 100);
            });

            // Aguardar geração dos códigos de barras e imprimir
            setTimeout(() => {
                printArea.style.display = 'block';
                window.print();
                printArea.style.display = 'none';
                showNotification(`${labels.length} etiqueta(s) preparada(s) para impressão!`, 'success');
            }, 500);
        }

        function saveProducts() {
            const productsWithoutPrice = products.filter(p => p.precoVenda === 0);
            
            if (productsWithoutPrice.length > 0) {
                const confirm = window.confirm(
                    `Ainda há ${productsWithoutPrice.length} produto(s) sem preço de venda.\n\nDeseja continuar mesmo assim?`
                );
                if (!confirm) return;
            }

            const dataToSave = {
                nfe: nfeData,
                products: products,
                exportDate: new Date().toISOString()
            };

            const blob = new Blob([JSON.stringify(dataToSave, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `produtos_nfe_${nfeData.numero}_${Date.now()}.json`;
            a.click();
            URL.revokeObjectURL(url);

            showNotification('Produtos salvos com sucesso!', 'success');
        }

        function exportToExcel() {
            if (products.length === 0) {
                showNotification('Não há produtos para exportar!', 'warning');
                return;
            }

            // Prepare data
            const data = products.map(p => ({
                'Item': p.index,
                'Código': p.codigo,
                'Produto': p.nome,
                'EAN-13': p.ean,
                'NCM': p.ncm,
                'Quantidade': p.quantidade,
                'Unidade': p.unidade,
                'Custo Unitário': p.valorUnitario.toFixed(2),
                'Custo Total': p.valorTotal.toFixed(2),
                'Preço Venda': p.precoVenda > 0 ? p.precoVenda.toFixed(2) : '',
                'Markup (%)': p.precoVenda > 0 ? p.markup.toFixed(2) : '',
                'Margem (%)': p.precoVenda > 0 ? p.margem.toFixed(2) : '',
                'Lucro Unitário': p.precoVenda > 0 ? p.lucro.toFixed(2) : ''
            }));

            // Create workbook
            const ws = XLSX.utils.json_to_sheet(data);
            
            // Set column widths
            ws['!cols'] = [
                { wch: 6 },  // Item
                { wch: 12 }, // Código
                { wch: 40 }, // Produto
                { wch: 15 }, // EAN-13
                { wch: 10 }, // NCM
                { wch: 10 }, // Quantidade
                { wch: 10 }, // Unidade
                { wch: 15 }, // Custo Unitário
                { wch: 15 }, // Custo Total
                { wch: 15 }, // Preço Venda
                { wch: 12 }, // Markup
                { wch: 12 }, // Margem
                { wch: 15 }  // Lucro
            ];

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Produtos");

            // Download
            const fileName = `produtos_nfe_${nfeData.numero}_${new Date().toISOString().split('T')[0]}.xlsx`;
            XLSX.writeFile(wb, fileName);

            showNotification('Excel exportado com sucesso!', 'success');
        }

        function exportToCSV() {
            if (products.length === 0) {
                showNotification('Não há produtos para exportar!', 'warning');
                return;
            }

            // Header
            let csv = 'Item;Código;Produto;EAN-13;NCM;Quantidade;Unidade;Custo Unit.;Custo Total;Preço Venda;Markup (%);Margem (%);Lucro Unit.\n';

            // Data
            products.forEach(p => {
                csv += `${p.index};`;
                csv += `"${p.codigo}";`;
                csv += `"${p.nome}";`;
                csv += `"${p.ean}";`;
                csv += `"${p.ncm}";`;
                csv += `${p.quantidade};`;
                csv += `"${p.unidade}";`;
                csv += `${p.valorUnitario.toFixed(2)};`;
                csv += `${p.valorTotal.toFixed(2)};`;
                csv += `${p.precoVenda > 0 ? p.precoVenda.toFixed(2) : ''};`;
                csv += `${p.precoVenda > 0 ? p.markup.toFixed(2) : ''};`;
                csv += `${p.precoVenda > 0 ? p.margem.toFixed(2) : ''};`;
                csv += `${p.precoVenda > 0 ? p.lucro.toFixed(2) : ''}`;
                csv += '\n';
            });

            // Download
            const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `produtos_nfe_${nfeData.numero}_${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            URL.revokeObjectURL(url);

            showNotification('CSV exportado com sucesso!', 'success');
        }

        function resetImport() {
            if (confirm('Tem certeza que deseja fazer uma nova importação? Os dados atuais serão perdidos.')) {
                nfeData = null;
                products = [];
                selectedProducts.clear();
                document.getElementById('uploadCard').style.display = 'block';
                document.getElementById('nfeInfoSection').style.display = 'none';
                document.getElementById('xmlFileInput').value = '';
            }
        }

        // Utility functions
        function formatCurrency(value) {
            return new Intl.NumberFormat('pt-BR', {
                style: 'currency',
                currency: 'BRL'
            }).format(value);
        }

        function formatCNPJ(cnpj) {
            if (!cnpj) return '';
            return cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
        }

        function formatDate(dateString) {
            if (!dateString) return '';
            const date = new Date(dateString);
            return date.toLocaleDateString('pt-BR') + ' ' + date.toLocaleTimeString('pt-BR');
        }

        function showNotification(message, type = 'success') {
            const container = document.getElementById('notificationContainer');
            
            const notification = document.createElement('div');
            notification.className = `notification is-${type} notification-custom`;
            notification.innerHTML = `
                <button class="delete" onclick="this.parentElement.remove()"></button>
                <strong>${message}</strong>
            `;
            
            container.appendChild(notification);
            
            setTimeout(() => {
                notification.remove();
            }, 5000);
        }
    