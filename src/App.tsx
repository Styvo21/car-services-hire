import { useEffect, useMemo, useState } from 'react';
import { api } from '@appdeploy/client';
import AccessGate from './AccessGate';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CarFront,
  Check,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';

type Vehicle = {
  id: string;
  name: string;
  category: string;
  plate: string;
  rate: number;
  status: string;
  image: string;
  imageUrl?: string;
};
type Booking = {
  id: string;
  customer: string;
  phone: string;
  vehicleId: string;
  vehicleName: string;
  startDate: string;
  endDate: string;
  amount: number;
  status: string;
};
const money = (n: number) =>
  new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(n || 0);
const today = new Date().toISOString().slice(0, 10);
function apiErrorMessage(err: unknown, fallback: string) {
  const value = err as { response?: { data?: { error?: string; message?: string } }; message?: string };
  return value?.response?.data?.error || value?.response?.data?.message || value?.message || fallback;
}
const blankVehicle = {
  name: '',
  category: 'Sedan',
  plate: '',
  rate: '',
  image: '',
};
const blankBooking = {
  customer: '',
  phone: '',
  vehicleId: '',
  startDate: today,
  endDate: today,
};

function FleetDashboard() {
  const [page, setPage] = useState('Overview');
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [vehicleForm, setVehicleForm] = useState(blankVehicle);
  const [bookingForm, setBookingForm] = useState(blankBooking);
  const [editing, setEditing] = useState<string | null>(null);
  const [modal, setModal] = useState<'vehicle' | 'booking' | null>(null);
  const [error, setError] = useState('');
  const [mobileNav, setMobileNav] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [v, b] = await Promise.all([
        api.get('/api/vehicles'),
        api.get('/api/bookings'),
      ]);
      setVehicles(v.data.items || []);
      setBookings(b.data.items || []);
    } catch {
      setError('Could not load your records. Please refresh and try again.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);

  const activeBookings = bookings.filter(
    b => b.status === 'Confirmed' || b.status === 'Pending'
  );
  const revenue = bookings
    .filter(b => b.status === 'Completed')
    .reduce((s, b) => s + Number(b.amount || 0), 0);
  const available = vehicles.filter(v => v.status === 'Available').length;
  const filtered = useMemo(
    () =>
      vehicles.filter(v =>
        (v.name + ' ' + v.category + ' ' + v.plate)
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [vehicles, query]
  );

  function openVehicle(v?: Vehicle) {
    setEditing(v?.id || null);
    setVehicleForm(
      v
        ? {
            name: v.name,
            category: v.category,
            plate: v.plate,
            rate: String(v.rate),
            image: v.image || '',
          }
        : blankVehicle
    );
    setSelectedPhoto(null);
    setPhotoPreview(v?.imageUrl || '');
    setModal('vehicle');
    setError('');
  }
  async function saveVehicle(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (
      !vehicleForm.name.trim() ||
      !vehicleForm.rate ||
      Number(vehicleForm.rate) <= 0
    ) {
      setError('Enter a vehicle name and a valid daily rate.');
      return;
    }
    let image = vehicleForm.image;
    try {
      if (selectedPhoto) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
          reader.onerror = () => reject(new Error('Could not read photo.'));
          reader.readAsDataURL(selectedPhoto);
        });
        const uploaded = await api.post('/api/vehicle-images', {
          fileName: selectedPhoto.name,
          contentType: selectedPhoto.type,
          base64,
        });
        image = uploaded.data.path;
      }
    } catch (err: unknown) {
      setError(apiErrorMessage(err, 'Photo upload failed. Check the image type and 4 MB size limit, then try again.'));
      return;
    }
    const payload = {
      ...vehicleForm,
      image,
      rate: Number(vehicleForm.rate),
      status: editing
        ? vehicles.find(v => v.id === editing)?.status || 'Available'
        : 'Available',
    };
    try {
      if (editing) await api.put('/api/vehicles/' + editing, payload);
      else await api.post('/api/vehicles', payload);
      setModal(null);
      await load();
    } catch (err: unknown) {
      setError(apiErrorMessage(err, 'Could not save vehicle. Please try again.'));
    }
  }
  async function removeVehicle(v: Vehicle) {
    if (!window.confirm('Delete ' + v.name + ' from your fleet?')) return;
    try {
      await api.delete('/api/vehicles/' + v.id);
      await load();
    } catch {
      setError('Could not delete this vehicle.');
    }
  }
  async function saveBooking(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const vehicle = vehicles.find(v => v.id === bookingForm.vehicleId);
    if (
      !bookingForm.customer.trim() ||
      !bookingForm.phone.trim() ||
      !vehicle ||
      !bookingForm.startDate ||
      !bookingForm.endDate ||
      bookingForm.endDate < bookingForm.startDate
    ) {
      setError('Complete all fields and check the booking dates.');
      return;
    }
    const days = Math.max(
      1,
      Math.ceil(
        (new Date(bookingForm.endDate).getTime() -
          new Date(bookingForm.startDate).getTime()) /
          86400000
      ) + 1
    );
    try {
      await api.post('/api/bookings', {
        ...bookingForm,
        vehicleName: vehicle.name,
        amount: days * Number(vehicle.rate),
        status: 'Pending',
      });
      setModal(null);
      setBookingForm(blankBooking);
      setPage('Bookings');
      await load();
    } catch {
      setError('Could not save booking. Please try again.');
    }
  }
  async function updateBooking(b: Booking, status: string) {
    try {
      await api.put('/api/bookings/' + b.id, { status });
      await load();
    } catch {
      setError('Could not update booking status.');
    }
  }

  const nav = [
    { name: 'Overview', icon: LayoutDashboard },
    { name: 'Vehicles', icon: CarFront },
    { name: 'Bookings', icon: CalendarDays },
  ];
  return (
    <div className="shell">
      <aside className={mobileNav ? 'sidebar open' : 'sidebar'}>
        <div className="brand">
          <div className="brand-mark">
            <CarFront size={25} strokeWidth={2.5} />
          </div>
          <div>
            <strong>CAR SERVICES.HIRE</strong>
            <span>FLEET MANAGEMENT</span>
          </div>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav>
          {nav.map(item => (
            <button
              key={item.name}
              className={page === item.name ? 'nav-item active' : 'nav-item'}
              onClick={() => {
                setPage(item.name);
                setMobileNav(false);
              }}
            >
              <item.icon size={18} />
              <span>{item.name}</span>
              {item.name === 'Bookings' && activeBookings.length > 0 && (
                <i>{activeBookings.length}</i>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <Activity size={17} />
            </div>
            <strong>Keep your fleet moving.</strong>
            <p>Stay on top of every booking and vehicle.</p>
          </div>
          <div className="profile">
            <div className="avatar">MK</div>
            <div>
              <strong>Fleet manager</strong>
              <span>Administrator</span>
            </div>
            <ChevronDown size={15} />
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <button
            className="mobile-menu"
            onClick={() => setMobileNav(!mobileNav)}
          >
            <Menu />
          </button>
          <div className="crumb">
            Workspace <span>/</span> <b>{page}</b>
          </div>
          <div className="top-actions">
            <span className="live-dot">
              ● <em>All systems normal</em>
            </span>
            <div className="top-avatar">MK</div>
          </div>
        </header>
        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                CAR SERVICES.HIRE <span> / </span> {page.toUpperCase()}
              </div>
              <h1>
                {page === 'Overview'
                  ? 'Your fleet, at a glance.'
                  : page === 'Vehicles'
                    ? 'The fleet.'
                    : 'Bookings & reservations.'}
              </h1>
              <p>
                {page === 'Overview'
                  ? 'A clear view of what is moving and what is earning.'
                  : page === 'Vehicles'
                    ? 'Manage your vehicles, rates and availability.'
                    : 'Keep every reservation organised from pickup to return.'}
              </p>
            </div>
            <div className="heading-actions">
              {page !== 'Bookings' && (
                <button
                  className="button primary"
                  onClick={() => openVehicle()}
                >
                  <Plus size={17} /> Add vehicle
                </button>
              )}
              {page === 'Bookings' && (
                <button
                  className="button primary"
                  onClick={() => {
                    setError('');
                    setBookingForm({
                      ...blankBooking,
                      vehicleId: vehicles[0]?.id || '',
                    });
                    setModal('booking');
                  }}
                >
                  <Plus size={17} /> New booking
                </button>
              )}
            </div>
          </div>
          {error && !modal && <div className="alert">{error}</div>}
          {page === 'Overview' && (
            <>
              <section className="metric-grid">
                <Metric
                  label="Total vehicles"
                  value={vehicles.length}
                  note={available + ' available now'}
                  icon={<CarFront />}
                />
                <Metric
                  label="Active bookings"
                  value={activeBookings.length}
                  note="Pending or confirmed"
                  icon={<CalendarDays />}
                />
                <Metric
                  label="Available fleet"
                  value={available}
                  note={
                    vehicles.length
                      ? Math.round((available / vehicles.length) * 100) +
                        '% of your fleet'
                      : 'Add your first vehicle'
                  }
                  icon={<Activity />}
                />
                <Metric
                  label="Completed revenue"
                  value={money(revenue)}
                  note="From completed bookings"
                  icon={<CircleDollarSign />}
                />
              </section>
              <section className="overview-grid">
                <div className="panel fleet-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Fleet overview</h2>
                      <p>Your vehicles and daily rates</p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => setPage('Vehicles')}
                    >
                      View all <ArrowUpRight size={14} />
                    </button>
                  </div>
                  {loading ? (
                    <div className="empty">Loading fleet…</div>
                  ) : vehicles.length === 0 ? (
                    <Empty
                      icon={<CarFront />}
                      title="Your fleet starts here"
                      text="Add your first vehicle to start managing your car hire business."
                      action="Add a vehicle"
                      onClick={() => openVehicle()}
                    />
                  ) : (
                    <div className="vehicle-list">
                      {vehicles.slice(0, 5).map(v => (
                        <div className="vehicle-row" key={v.id}>
                          <div className="car-thumb">                              {v.imageUrl ? <img src={v.imageUrl} alt={v.name} /> : <CarFront size={22} />}
                            </div>
                            <div className="vehicle-info">
                            <strong>{v.name}</strong>
                            <span>
                              {v.category} · {v.plate || 'No registration'}
                            </span>
                          </div>
                          <div className="vehicle-rate">
                            <strong>{money(v.rate)}</strong>
                            <span>per day</span>
                          </div>
                          <Status value={v.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="panel activity-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Recent bookings</h2>
                      <p>Latest customer reservations</p>
                    </div>
                    <button
                      className="icon-button"
                      onClick={() => setPage('Bookings')}
                    >
                      <ArrowUpRight size={17} />
                    </button>
                  </div>
                  {bookings.length === 0 ? (
                    <Empty
                      icon={<CalendarDays />}
                      title="No bookings yet"
                      text="New reservations will appear here."
                    />
                  ) : (
                    <div className="booking-mini">
                      {bookings.slice(0, 5).map(b => (
                        <div className="mini-row" key={b.id}>
                          <div className="mini-avatar">
                            {b.customer.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="mini-info">
                            <strong>{b.customer}</strong>
                            <span>
                              {b.vehicleName || 'Vehicle'} · {b.startDate}
                            </span>
                          </div>
                          <div className="mini-amount">{money(b.amount)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
              <div className="bottom-note">
                <div className="note-symbol">
                  <Check size={16} />
                </div>
                <div>
                  <strong>A better view of every journey.</strong>
                  <span>
                    Keep vehicle details current and record each reservation as
                    it comes in.
                  </span>
                </div>
                <button onClick={() => setPage('Bookings')}>
                  Manage bookings <ArrowUpRight size={14} />
                </button>
              </div>
            </>
          )}
          {page === 'Vehicles' && (
            <section className="panel table-panel">
              <div className="table-toolbar">
                <div>
                  <h2>
                    Vehicle inventory{' '}
                    <span className="count">{vehicles.length}</span>
                  </h2>
                  <p>All vehicles in your fleet</p>
                </div>
                <div className="searchbox">
                  <Search size={16} />
                  <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Search vehicles..."
                  />
                </div>
              </div>
              {loading ? (
                <div className="empty">Loading vehicles…</div>
              ) : filtered.length === 0 ? (
                <Empty
                  icon={<CarFront />}
                  title={query ? 'No matching vehicles' : 'No vehicles added'}
                  text={
                    query
                      ? 'Try another search term.'
                      : 'Add vehicles to build your fleet inventory.'
                  }
                  action={!query ? 'Add a vehicle' : undefined}
                  onClick={() => openVehicle()}
                />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>VEHICLE</th>
                        <th>REGISTRATION</th>
                        <th>DAILY RATE</th>
                        <th>AVAILABILITY</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map(v => (
                        <tr key={v.id}>
                          <td>
                            <div className="table-car">
                              <div className="car-thumb">
                                {v.imageUrl ? <img src={v.imageUrl} alt={v.name} /> : <CarFront size={20} />}
                              </div>
                              <div>
                                <strong>{v.name}</strong>
                                <span>{v.category}</span>
                              </div>
                            </div>
                          </td>
                          <td>{v.plate || '—'}</td>
                          <td className="rate-cell">{money(v.rate)}</td>
                          <td>
                            <Status value={v.status} />
                          </td>
                          <td>
                            <div className="row-actions">
                              <button onClick={() => openVehicle(v)}>
                                Edit
                              </button>
                              <button
                                className="delete-action"
                                onClick={() => removeVehicle(v)}
                                aria-label="Delete vehicle"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          {page === 'Bookings' && (
            <section className="panel table-panel">
              <div className="table-toolbar">
                <div>
                  <h2>
                    All bookings{' '}
                    <span className="count">{bookings.length}</span>
                  </h2>
                  <p>Reservations and their current status</p>
                </div>
                <span className="date-chip">
                  <Clock3 size={15} /> Updated live
                </span>
              </div>
              {loading ? (
                <div className="empty">Loading bookings…</div>
              ) : bookings.length === 0 ? (
                <Empty
                  icon={<CalendarDays />}
                  title="No reservations yet"
                  text="Create a booking when a customer reserves a vehicle."
                  action="Create booking"
                  onClick={() => {
                    setBookingForm({
                      ...blankBooking,
                      vehicleId: vehicles[0]?.id || '',
                    });
                    setModal('booking');
                  }}
                />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>CUSTOMER</th>
                        <th>VEHICLE</th>
                        <th>DATES</th>
                        <th>AMOUNT</th>
                        <th>STATUS</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map(b => (
                        <tr key={b.id}>
                          <td>
                            <div className="customer-cell">
                              <strong>{b.customer}</strong>
                              <span>{b.phone}</span>
                            </div>
                          </td>
                          <td>{b.vehicleName}</td>
                          <td>
                            {b.startDate}
                            <span className="date-to">to {b.endDate}</span>
                          </td>
                          <td className="rate-cell">{money(b.amount)}</td>
                          <td>
                            <Status value={b.status} />
                          </td>
                          <td>
                            <select
                              className="status-select"
                              value={b.status}
                              onChange={e => updateBooking(b, e.target.value)}
                              aria-label="Update booking status"
                            >
                              <option>Pending</option>
                              <option>Confirmed</option>
                              <option>Completed</option>
                              <option>Cancelled</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
          <footer>
            © {new Date().getFullYear()} car services.hire{' '}
            <span>Built for smoother journeys.</span>
          </footer>
        </div>
      </main>
      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={e => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <form
            className="modal"
            onSubmit={modal === 'vehicle' ? saveVehicle : saveBooking}
          >
            <div className="modal-head">
              <div>
                <div className="eyebrow">CAR SERVICES.HIRE / MANAGEMENT</div>
                <h2>
                  {modal === 'vehicle'
                    ? editing
                      ? 'Edit vehicle'
                      : 'Add a vehicle'
                    : 'New booking'}
                </h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setModal(null)}
              >
                <X />
              </button>
            </div>
            {modal === 'vehicle' ? (
              <div className="form-grid">
                <label className="full">
                  Vehicle name
                  <input
                    required
                    placeholder="e.g. Toyota Premio"
                    value={vehicleForm.name}
                    onChange={e =>
                      setVehicleForm({ ...vehicleForm, name: e.target.value })
                    }
                  />
                </label>
                <label>
                  Category
                  <select
                    value={vehicleForm.category}
                    onChange={e =>
                      setVehicleForm({
                        ...vehicleForm,
                        category: e.target.value,
                      })
                    }
                  >
                    <option>Sedan</option>
                    <option>SUV</option>
                    <option>Van</option>
                    <option>Luxury</option>
                    <option>Pickup</option>
                    <option>Other</option>
                  </select>
                </label>
                <label>
                  Registration
                  <input
                    placeholder="e.g. KDA 123A"
                    value={vehicleForm.plate}
                    onChange={e =>
                      setVehicleForm({ ...vehicleForm, plate: e.target.value })
                    }
                  />
                </label>
                <label className="full">
                  Daily rate (KES)
                  <input
                    required
                    type="number"
                    min="1"
                    placeholder="3500"
                    value={vehicleForm.rate}
                    onChange={e =>
                      setVehicleForm({ ...vehicleForm, rate: e.target.value })
                    }
                  />
                </label>
                <label className="full photo-field">
                  Vehicle photo <span className="optional">Optional · JPG, PNG or WEBP · up to 4 MB</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={e => {
                      const file = e.target.files?.[0] || null;
                      if (file && file.size > 4 * 1024 * 1024) {
                        setError('Choose a photo smaller than 4 MB.');
                        e.currentTarget.value = '';
                        return;
                      }
                      setSelectedPhoto(file);
                      if (file) setPhotoPreview(URL.createObjectURL(file));
                    }}
                  />
                  {photoPreview && <img className="photo-preview" src={photoPreview} alt="Vehicle preview" />}
                </label>
              </div>
            ) : (
              <div className="form-grid">
                <label className="full">
                  Customer name
                  <input
                    required
                    placeholder="Full name"
                    value={bookingForm.customer}
                    onChange={e =>
                      setBookingForm({
                        ...bookingForm,
                        customer: e.target.value,
                      })
                    }
                  />
                </label>
                <label className="full">
                  Phone number
                  <input
                    required
                    placeholder="+254..."
                    value={bookingForm.phone}
                    onChange={e =>
                      setBookingForm({ ...bookingForm, phone: e.target.value })
                    }
                  />
                </label>
                <label className="full">
                  Vehicle
                  <select
                    required
                    value={bookingForm.vehicleId}
                    onChange={e =>
                      setBookingForm({
                        ...bookingForm,
                        vehicleId: e.target.value,
                      })
                    }
                  >
                    <option value="">Select a vehicle</option>
                    {vehicles.map(v => (
                      <option key={v.id} value={v.id}>
                        {v.name} · {money(v.rate)}/day
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Pickup date
                  <input
                    type="date"
                    required
                    value={bookingForm.startDate}
                    onChange={e =>
                      setBookingForm({
                        ...bookingForm,
                        startDate: e.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Return date
                  <input
                    type="date"
                    min={bookingForm.startDate}
                    required
                    value={bookingForm.endDate}
                    onChange={e =>
                      setBookingForm({
                        ...bookingForm,
                        endDate: e.target.value,
                      })
                    }
                  />
                </label>
                <p className="form-hint full">
                  The booking total is calculated automatically from the daily
                  rate and rental duration.
                </p>
              </div>
            )}
            {error && <div className="alert">{error}</div>}
            <div className="modal-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button className="button primary" type="submit" disabled={false}>
                {modal === 'vehicle'
                  ? editing
                    ? 'Save changes'
                    : 'Add vehicle'
                  : 'Create booking'}{' '}
                <ArrowUpRight size={15} />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
function Metric({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string | number;
  note: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <div>{icon}</div>
      </div>
      <strong className="metric-value">{value}</strong>
      <span className="metric-note">{note}</span>
    </div>
  );
}
function Status({ value }: { value: string }) {
  const cls = value.toLowerCase().replaceAll(' ', '-');
  return (
    <span className={'status ' + cls}>
      <i />
      {value}
    </span>
  );
}
function Empty({
  icon,
  title,
  text,
  action,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <strong>{title}</strong>
      <p>{text}</p>
      {action && (
        <button className="button primary" onClick={onClick}>
          <Plus size={16} />
          {action}
        </button>
      )}
    </div>
  );
}
export default function App() { return <AccessGate><FleetDashboard /></AccessGate>; }
