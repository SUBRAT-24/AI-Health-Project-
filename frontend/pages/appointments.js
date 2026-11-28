// Appointments JavaScript - Connected to Flask Backend

document.addEventListener('DOMContentLoaded', function () {
    if (!window.healthAssistant.isAuthenticated()) {
        window.location.href = 'login.html';
        return;
    }
    loadAppointments();
    setupForm();
});

function setupForm() {
    const form = document.getElementById('appointmentForm');
    if (form) {
        form.addEventListener('submit', handleBookAppointment);
    }
}

async function loadAppointments() {
    const tbody = document.getElementById('appointmentsBody');
    if (!tbody) return;

    try {
        const appointments = await window.healthAssistant.getAppointments();

        if (!appointments || appointments.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" style="text-align: center; padding: 3rem; color: var(--text-muted);">
                        No appointments yet. Click "Book Appointment" to schedule one.
                    </td>
                </tr>
            `;
            return;
        }

        const escape = window.healthPages.escapeHtml;
        tbody.innerHTML = appointments.map((apt, index) => {
            const statusMap = {
                'scheduled': { cls: 'warning', label: 'Scheduled' },
                'confirmed': { cls: 'normal', label: 'Confirmed' },
                'completed': { cls: 'normal', label: 'Completed' },
                'cancelled': { cls: 'critical', label: 'Cancelled' }
            };
            const key = statusMap[apt.status] ? apt.status : 'scheduled';
            const status = statusMap[key];
            const aptDate = new Date(apt.appointment_date);

            return `
                <tr class="tl-item" data-id="${Number(apt.id)}" data-status="${key}" style="--i:${Math.min(index, 8)}">
                    <td class="tl-main"><strong>🩺 ${escape(window.healthAssistant.formatDoctorName(apt.doctor_name))}</strong>
                        <span class="tl-sub">${escape(apt.doctor_specialization || 'General')}</span></td>
                    <td class="tl-sub">${aptDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} at ${aptDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</td>
                    <td><span class="health-item-status ${status.cls}">${status.label}</span></td>
                    <td>
                        ${key !== 'cancelled' && key !== 'completed' ? `
                            <button class="btn btn-sm btn-danger" onclick="cancelAppointment(${Number(apt.id)})">Cancel</button>
                        ` : ''}
                    </td>
                </tr>
            `;
        }).join('');

    } catch (error) {
        console.error('Error loading appointments:', error);
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; padding: 2rem; color: var(--text-muted);">
                    Failed to load appointments. Please try again.
                </td>
            </tr>
        `;
    }
}

async function handleBookAppointment(e) {
    e.preventDefault();

    const data = {
        doctor: document.getElementById('doctorName').value,
        specialization: document.getElementById('specialization').value,
        appointment_date: document.getElementById('appointmentDate').value,
        reason: document.getElementById('reason').value
    };

    // Keep the form open with its values if booking fails
    if (!await window.healthAssistant.bookAppointment(data)) return;
    closeBookModal();
    document.getElementById('appointmentForm').reset();
    await loadAppointments();
}

async function cancelAppointment(id) {
    if (!confirm('Are you sure you want to cancel this appointment?')) return;

    if (!await window.healthAssistant.cancelAppointment(id)) return;

    const row = document.querySelector(`.tl-item[data-id="${id}"]`);
    if (row && row.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await row.animate([
            { transform: 'none', opacity: 1 },
            { transform: 'translateX(-8px) rotate(-1deg)', opacity: 1, offset: 0.2 },
            { transform: 'translateX(110%) rotate(4deg)', opacity: 0 }
        ], { duration: 550, easing: 'ease-in' }).finished.catch(() => {});
    }
    await loadAppointments();
}

function openBookModal() {
    const modal = document.getElementById('bookModal');
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('active');
    }
}

function closeBookModal() {
    const modal = document.getElementById('bookModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.remove('active');
    }
}

window.addEventListener('click', function (event) {
    const modal = document.getElementById('bookModal');
    if (event.target === modal) closeBookModal();
});
