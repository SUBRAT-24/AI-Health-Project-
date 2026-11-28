// Health Tracking JavaScript

let healthChart = null;

document.addEventListener('DOMContentLoaded', function () {
    if (!window.healthAssistant || !window.healthAssistant.isAuthenticated()) {
        window.location.href = 'login.html';
        return;
    }
    refreshHealth();
});

function selectedDays() {
    return parseInt(document.getElementById('timePeriod').value, 10) || 30;
}

// Reload the table, summary and chart for the chosen period
function refreshHealth() {
    loadHealthData();
    loadHealthChart();
}

async function loadHealthData() {
    try {
        const healthData = await window.healthAssistant.getHealthData(selectedDays());

        if (healthData && healthData.length > 0) {
            displayRecords(healthData);
            generateSummary(healthData);
        } else {
            document.getElementById('recordsBody').innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 2rem; color: #999;">No records in this period. Add data from your Dashboard.</td></tr>';
            document.getElementById('healthSummary').innerHTML = '<p style="color: #999;">No data available for summary.</p>';
        }
    } catch (error) {
        console.error('Error loading health data:', error);
    }
}

function displayRecords(records) {
    const tbody = document.getElementById('recordsBody');
    let html = '';

    records.slice(0, 50).forEach(record => {
        const date = new Date(record.timestamp);
        const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

        html += `
            <tr style="border-bottom: 1px solid #f0f0f0;">
                <td style="padding: 1rem;">${dateStr}</td>
                <td style="padding: 1rem;">${record.heart_rate || '-'} bpm</td>
                <td style="padding: 1rem;">${record.systolic || '-'}/${record.diastolic || '-'} mmHg</td>
                <td style="padding: 1rem;">${record.weight || '-'} kg</td>
                <td style="padding: 1rem;">${record.temperature || '-'} °C</td>
                <td style="padding: 1rem; font-size: 0.9rem;">${record.notes ? window.healthPages.escapeHtml(record.notes.length > 30 ? record.notes.substring(0, 30) + '...' : record.notes) : '-'}</td>
            </tr>
        `;
    });

    tbody.innerHTML = html;
}

async function loadHealthChart() {
    try {
        const healthData = await window.healthAssistant.getHealthData(selectedDays());

        const empty = !healthData || healthData.length === 0;
        document.getElementById('chartEmpty').hidden = !empty;
        document.getElementById('healthChart').parentElement.hidden = empty;
        if (empty) return;

        // Process data for chart
        const chartData = {
            labels: [],
            heartRate: [],
            weight: []
        };

        // Reverse to chronological order
        const sorted = [...healthData].reverse();
        sorted.forEach(record => {
            const date = new Date(record.timestamp);
            const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            chartData.labels.push(dateStr);
            // A missing value leaves a gap instead of dropping to zero
            chartData.heartRate.push(record.heart_rate || null);
            chartData.weight.push(record.weight || null);
        });

        renderChart(chartData);
    } catch (error) {
        console.error('Error loading chart:', error);
    }
}

// Reveals the lines from left to right
const drawIn = {
    id: 'drawIn',
    beforeDatasetsDraw(chart) {
        const { ctx, chartArea } = chart;
        ctx.save();
        ctx.beginPath();
        ctx.rect(chartArea.left - 6, 0, (chartArea.width + 12) * (chart.$progress ?? 1), chart.height);
        ctx.clip();
    },
    afterDatasetsDraw(chart) {
        chart.ctx.restore();
    }
};

// Vertical guide line under the pointer
const crosshair = {
    id: 'crosshair',
    afterDatasetsDraw(chart) {
        const active = chart.tooltip?.getActiveElements() || [];
        if (!active.length) return;
        const { ctx, chartArea } = chart;
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim();
        ctx.moveTo(active[0].element.x, chartArea.top);
        ctx.lineTo(active[0].element.x, chartArea.bottom);
        ctx.stroke();
        ctx.restore();
    }
};

function animateDraw(chart) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    chart.$progress = 0;
    let start = null;
    const step = now => {
        if (chart !== healthChart) return; // replaced by a newer chart
        start ??= now;
        chart.$progress = Math.min(1, (now - start) / 1200);
        chart.draw();
        if (chart.$progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

function renderChart(data) {
    const ctx = document.getElementById('healthChart').getContext('2d');

    if (healthChart) {
        healthChart.destroy();
    }

    healthChart = new Chart(ctx, {
        type: 'line',
        plugins: [drawIn, crosshair],
        data: {
            labels: data.labels,
            datasets: [
                {
                    label: 'Heart Rate (bpm)',
                    data: data.heartRate,
                    borderColor: '#ff6f00',
                    backgroundColor: 'rgba(255, 111, 0, 0.1)',
                    tension: 0.4
                },
                {
                    label: 'Weight (kg)',
                    data: data.weight,
                    borderColor: '#00796b',
                    backgroundColor: 'rgba(0, 121, 107, 0.1)',
                    tension: 0.4,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: {
                        display: true,
                        text: 'Heart Rate (bpm)'
                    }
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    title: {
                        display: true,
                        text: 'Weight (kg)'
                    },
                    grid: {
                        drawOnChartArea: false,
                    },
                }
            }
        }
    });
    animateDraw(healthChart);
}

function generateSummary(records) {
    if (!records || records.length === 0) return;


    const heartRates = records.filter(r => r.heart_rate).map(r => r.heart_rate);
    const weights = records.filter(r => r.weight).map(r => r.weight);

    let summary = '<ul style="list-style: none; padding: 0;">';

    if (heartRates.length > 0) {
        const avgHR = (heartRates.reduce((a, b) => a + b) / heartRates.length).toFixed(1);
        summary += `<li style="padding: 0.8rem; border-bottom: 1px solid #f0f0f0;">
            <strong>Average Heart Rate:</strong> ${avgHR} bpm
        </li>`;
    }

    if (weights.length > 0) {
        const avgWeight = (weights.reduce((a, b) => a + b) / weights.length).toFixed(1);
        summary += `<li style="padding: 0.8rem; border-bottom: 1px solid #f0f0f0;">
            <strong>Average Weight:</strong> ${avgWeight} kg
        </li>`;
    }

    summary += '</ul>';

    document.getElementById('healthSummary').innerHTML = summary;
}

async function exportData() {
    const records = await window.healthAssistant.getHealthData(selectedDays());
    if (!records.length) {
        window.healthAssistant.showToast('No health data to export', 'info');
        return;
    }
    const columns = ['timestamp', 'heart_rate', 'systolic', 'diastolic', 'weight', 'temperature', 'notes'];
    const cell = value => {
        let text = String(value ?? '');
        if (/^[=+\-@]/.test(text)) text = "'" + text; // stop spreadsheets running it as a formula
        return `"${text.replace(/"/g, '""')}"`;
    };
    const rows = [columns.join(','), ...records.map(r => columns.map(c => cell(r[c])).join(','))];
    const url = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `health_records_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    window.healthAssistant.showToast('Records exported', 'success');
}
