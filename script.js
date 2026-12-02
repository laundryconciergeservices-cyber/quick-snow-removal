const pricing = {
  driveway: 30,
  sidewalk: 10,
  drivewayAndSidewalk: 40
};

let displayedMonth = new Date();
displayedMonth.setDate(1);

const monthLabel = document.getElementById('calendar-month');
const calendarDays = document.getElementById('calendar-days');
const selectedDateLabel = document.getElementById('selected-date');
const timeSlots = document.getElementById('time-slots');

let selectedAppointmentDate = null;
let selectedAppointmentTime = '';

const bookedSlots = new Set(JSON.parse(localStorage.getItem('snowRemovalBookedSlots') || '[]'));

const serviceSelect = document.getElementById('service');
const bookingService = document.getElementById('booking-service');
const bookingDate = document.getElementById('booking-date');
const bookingTime = document.getElementById('booking-time');
const bookingServiceSummary = document.getElementById('booking-service-summary');

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function slotKey(date, time) {
  return `${dateKey(date)}|${time}`;
}

function formatTime(totalMinutes) {
  const hour24 = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const hour12 = hour24 % 12 || 12;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  return `${hour12}:${minutes.toString().padStart(2, '0')} ${period}`;
}

function getTimeSlots(dayOfWeek) {
  const slots = [];
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const start = isWeekend ? 8 * 60 : 17 * 60;
  const end = isWeekend ? 14 * 60 : 19 * 60;

  for (let time = start; time < end; time += 20) {
    slots.push(formatTime(time));
  }

  return slots;
}

function selectDate(date, button) {
  document.querySelectorAll('.calendar-day.selected').forEach(day => {
    day.classList.remove('selected');
  });
  button.classList.add('selected');
  selectedAppointmentDate = date;
  selectedAppointmentTime = '';
  bookingDate.value = dateKey(date);
  bookingTime.value = '';

  const dateText = date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
  selectedDateLabel.textContent = dateText;
  document.getElementById('booking-appointment-summary').textContent = 'Choose a time';
  timeSlots.innerHTML = '';

  getTimeSlots(date.getDay()).forEach(time => {
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = 'time-slot';
    slot.textContent = time;

    if (bookedSlots.has(slotKey(date, time))) {
      slot.disabled = true;
      slot.textContent = `${time} - Unavailable`;
      slot.style.opacity = '0.5';
      slot.style.cursor = 'not-allowed';
    } else {
      slot.addEventListener('click', () => {
        document.querySelectorAll('.time-slot.selected').forEach(selected => {
          selected.classList.remove('selected');
        });
        slot.classList.add('selected');
        selectedAppointmentTime = time;
        bookingTime.value = time;
        document.getElementById('booking-appointment-summary').textContent = `${dateText} at ${time}`;
      });
    }
    timeSlots.appendChild(slot);
  });
}

function renderCalendar() {
  const year = displayedMonth.getFullYear();
  const month = displayedMonth.getMonth();
  monthLabel.textContent = displayedMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  });
  calendarDays.innerHTML = '';

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < firstDay; i++) {
    const emptyDay = document.createElement('div');
    emptyDay.className = 'calendar-day empty';
    calendarDays.appendChild(emptyDay);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'calendar-day';
    button.textContent = day;

    if (date < today) {
      button.disabled = true;
      button.style.opacity = '0.4';
      button.style.cursor = 'not-allowed';
    } else {
      button.addEventListener('click', () => selectDate(date, button));
    }

    calendarDays.appendChild(button);
  }
}

serviceSelect.addEventListener('change', () => {
  const selectedOption = serviceSelect.options[serviceSelect.selectedIndex];
  bookingService.value = serviceSelect.value;
  bookingServiceSummary.textContent = serviceSelect.value
    ? selectedOption.textContent
    : 'Select a service above';
});

document.getElementById('booking-form').addEventListener('submit', async event => {
  event.preventDefault();

  if (!bookingService.value) {
    document.getElementById('booking-message').textContent = 'Please select a service.';
    return;
  }

  if (!selectedAppointmentDate || !selectedAppointmentTime) {
    document.getElementById('booking-message').textContent = 'Please choose a date and time.';
    return;
  }

  const form = event.target;
  const formData = new FormData(form);

  try {
    const response = await fetch(form.action, {
      method: form.method,
      body: formData,
      headers: { Accept: 'application/json' }
    });

    if (!response.ok) {
      throw new Error('Form submission failed');
    }

    const key = slotKey(selectedAppointmentDate, selectedAppointmentTime);
    bookedSlots.add(key);
    localStorage.setItem('snowRemovalBookedSlots', JSON.stringify([...bookedSlots]));

    document.getElementById('booking-message').textContent = 'Booking submitted! This time slot is now unavailable.';
    form.reset();
    selectedAppointmentDate = null;
    selectedAppointmentTime = '';
    bookingServiceSummary.textContent = 'Select a service above';
    document.getElementById('booking-appointment-summary').textContent = 'Choose a date and time';
    selectedDateLabel.textContent = 'Choose a date';
    timeSlots.innerHTML = '';
    document.querySelectorAll('.calendar-day.selected').forEach(day => {
      day.classList.remove('selected');
    });
    renderCalendar();
  } catch (error) {
    document.getElementById('booking-message').textContent = 'Unable to submit the booking. Please try again.';
  }
});

document.getElementById('previous-month').addEventListener('click', () => {
  displayedMonth = new Date(
    displayedMonth.getFullYear(),
    displayedMonth.getMonth() - 1,
    1
  );
  renderCalendar();
});

document.getElementById('next-month').addEventListener('click', () => {
  displayedMonth = new Date(
    displayedMonth.getFullYear(),
    displayedMonth.getMonth() + 1,
    1
  );
  renderCalendar();
});

renderCalendar();