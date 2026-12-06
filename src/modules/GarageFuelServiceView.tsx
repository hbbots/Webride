import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bike,
  CheckCircle2,
  Fuel,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  FuelLog,
  NearbyServiceItem,
  ServiceItem,
  Vehicle,
} from '../types/rider';
import { createHondaDioPreset } from '../services/storage';
import { formatINR } from '../utils/geo';

interface GarageViewProps {
  vehicles: Vehicle[];
  onAddVehicle: (v: Vehicle) => void;
  onSetActiveVehicle: (id: string) => void;
  onDeleteVehicle: (id: string) => void;
  onUpdateOdometer: (id: string, odo: number) => void;
}

function daysUntil(dateStr: string): number {
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / 86400_000);
}

export const GarageView: React.FC<GarageViewProps> = ({
  vehicles,
  onAddVehicle,
  onSetActiveVehicle,
  onDeleteVehicle,
  onUpdateOdometer,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [makeModel, setMakeModel] = useState('');
  const [type, setType] = useState<Vehicle['type']>('Scooter');
  const [registration, setRegistration] = useState('');
  const [tankCapacityL, setTankCapacityL] = useState('5.3');
  const [mileageKmL, setMileageKmL] = useState('45');
  const [odometerKm, setOdometerKm] = useState('1500');
  const [serviceIntervalKm, setServiceIntervalKm] = useState('4000');
  const [insuranceExpiry, setInsuranceExpiry] = useState('2027-06-01');
  const [pucExpiry, setPucExpiry] = useState('2027-01-15');
  const [rcExpiry, setRcExpiry] = useState('2040-06-01');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const odo = Number(odometerKm) || 0;
    onAddVehicle({
      id: `veh_${Date.now()}`,
      name: name.trim(),
      makeModel: makeModel.trim() || name.trim(),
      type,
      registration: registration.trim().toUpperCase() || 'KL-01-XX-0000',
      tankCapacityL: Number(tankCapacityL) || 5,
      mileageKmL: Number(mileageKmL) || 45,
      odometerKm: odo,
      serviceIntervalKm: Number(serviceIntervalKm) || 4000,
      lastServiceKm: odo,
      lastServiceDate: new Date().toISOString().slice(0, 10),
      insuranceExpiry,
      pucExpiry,
      rcExpiry,
      isActive: vehicles.length === 0,
    });
    setName('');
    setMakeModel('');
    setRegistration('');
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display">Vehicle Garage</h1>
          <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
            Manage scooters & motorcycles, odometer, tank range, and Insurance / PUC / RC validity.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onAddVehicle(createHondaDioPreset())}
            className="min-h-[44px] px-4 rounded-xl text-sm font-semibold rx-surface-2 inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Quick-Add Honda Dio 125 X</span>
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center gap-2"
            style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
          >
            <Bike className="w-4 h-4" />
            <span>{showForm ? 'Cancel' : 'Add Custom Vehicle'}</span>
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="rx-panel rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Display Name (e.g. Royal Enfield Himalayan)"
              className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
              required
            />
            <input
              type="text"
              value={makeModel}
              onChange={(e) => setMakeModel(e.target.value)}
              placeholder="Make & Model"
              className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as Vehicle['type'])}
              className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
            >
              <option value="Scooter">Scooter</option>
              <option value="Motorcycle">Motorcycle</option>
              <option value="EV Two-Wheeler">EV Two-Wheeler</option>
            </select>

            <input
              type="text"
              value={registration}
              onChange={(e) => setRegistration(e.target.value)}
              placeholder="Registration (e.g. KL-07-AB-1234)"
              className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
            />
            <input
              type="number"
              step="0.1"
              value={tankCapacityL}
              onChange={(e) => setTankCapacityL(e.target.value)}
              placeholder="Tank Capacity (L)"
              className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
            />
            <input
              type="number"
              step="0.5"
              value={mileageKmL}
              onChange={(e) => setMileageKmL(e.target.value)}
              placeholder="Expected Mileage (km/L)"
              className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
            />
            <input
              type="number"
              value={odometerKm}
              onChange={(e) => setOdometerKm(e.target.value)}
              placeholder="Current Odometer (km)"
              className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
            />
            <input
              type="number"
              value={serviceIntervalKm}
              onChange={(e) => setServiceIntervalKm(e.target.value)}
              placeholder="Service Interval (km)"
              className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
            />
            <div className="text-xs flex flex-col justify-center px-1" style={{ color: 'var(--rx-muted)' }}>
              <span>Enter document expiry dates below</span>
            </div>
            <label className="text-xs space-y-1">
              <span style={{ color: 'var(--rx-muted)' }}>Insurance Expiry</span>
              <input
                type="date"
                value={insuranceExpiry}
                onChange={(e) => setInsuranceExpiry(e.target.value)}
                className="w-full min-h-[42px] rounded-xl px-3 text-sm rx-surface-2"
              />
            </label>
            <label className="text-xs space-y-1">
              <span style={{ color: 'var(--rx-muted)' }}>PUC Expiry</span>
              <input
                type="date"
                value={pucExpiry}
                onChange={(e) => setPucExpiry(e.target.value)}
                className="w-full min-h-[42px] rounded-xl px-3 text-sm rx-surface-2"
              />
            </label>
            <label className="text-xs space-y-1">
              <span style={{ color: 'var(--rx-muted)' }}>RC Validity</span>
              <input
                type="date"
                value={rcExpiry}
                onChange={(e) => setRcExpiry(e.target.value)}
                className="w-full min-h-[42px] rounded-xl px-3 text-sm rx-surface-2"
              />
            </label>
          </div>
          <button
            type="submit"
            className="min-h-[48px] px-5 rounded-xl text-sm font-bold"
            style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
          >
            Save Vehicle to Garage
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {vehicles.map((v) => {
          const insDays = daysUntil(v.insuranceExpiry);
          const pucDays = daysUntil(v.pucExpiry);
          const estRangeKm = Math.round(v.tankCapacityL * v.mileageKmL);
          const nextSvcAt = v.lastServiceKm + v.serviceIntervalKm;
          const kmToService = nextSvcAt - v.odometerKm;

          return (
            <div
              key={v.id}
              className="rx-panel rounded-2xl p-4 sm:p-5 space-y-3 border"
              style={v.isActive ? { borderColor: 'var(--rx-accent)' } : undefined}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold" style={{ color: v.isActive ? 'var(--rx-accent)' : 'var(--rx-muted)' }}>
                    {v.isActive ? 'Active Ride Vehicle' : v.type} · {v.registration}
                  </div>
                  <h2 className="text-lg font-bold font-display">{v.name}</h2>
                  <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                    {v.makeModel}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!v.isActive && (
                    <button
                      type="button"
                      onClick={() => onSetActiveVehicle(v.id)}
                      className="min-h-[40px] px-3 rounded-xl text-xs font-bold"
                      style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
                    >
                      Set Active
                    </button>
                  )}
                  {vehicles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteVehicle(v.id)}
                      className="min-h-[40px] min-w-[40px] rounded-xl rx-surface-2 flex items-center justify-center text-red-400"
                      aria-label="Delete vehicle"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rx-surface-2 rounded-xl p-2.5">
                  <div style={{ color: 'var(--rx-muted)' }}>Odometer</div>
                  <div className="text-sm font-bold font-mono-telemetry">{v.odometerKm.toLocaleString('en-IN')} km</div>
                </div>
                <div className="rx-surface-2 rounded-xl p-2.5">
                  <div style={{ color: 'var(--rx-muted)' }}>Tank / Range</div>
                  <div className="text-sm font-bold font-mono-telemetry">
                    {v.tankCapacityL}L · ~{estRangeKm} km
                  </div>
                </div>
                <div className="rx-surface-2 rounded-xl p-2.5">
                  <div style={{ color: 'var(--rx-muted)' }}>Mileage</div>
                  <div className="text-sm font-bold font-mono-telemetry">{v.mileageKmL} km/L</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                <span className={insDays <= 30 ? 'text-amber-400 font-bold' : ''}>
                  Insurance: {v.insuranceExpiry} ({insDays}d)
                </span>
                <span className={pucDays <= 20 ? 'text-amber-400 font-bold' : ''}>
                  PUC: {v.pucExpiry} ({pucDays}d)
                </span>
                <span>
                  Service due: {kmToService <= 0 ? 'Overdue' : `${kmToService} km`}
                </span>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <label className="text-xs" style={{ color: 'var(--rx-muted)' }}>
                  Update Odo:
                </label>
                <input
                  type="number"
                  defaultValue={v.odometerKm}
                  onBlur={(e) => {
                    const next = Number(e.target.value);
                    if (Number.isFinite(next) && next >= 0) onUpdateOdometer(v.id, next);
                  }}
                  className="w-28 min-h-[38px] rounded-lg px-2.5 text-xs font-mono-telemetry rx-surface-2"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const FuelManagerView: React.FC<{
  vehicles: Vehicle[];
  activeVehicle: Vehicle | null;
  fuelLogs: FuelLog[];
  favStations: NearbyServiceItem[];
  defaultPriceInr: number;
  onAddFuelLog: (log: Omit<FuelLog, 'id'>) => void;
  onDeleteFuelLog: (id: string) => void;
}> = ({
  vehicles,
  activeVehicle,
  fuelLogs,
  favStations,
  defaultPriceInr,
  onAddFuelLog,
  onDeleteFuelLog,
}) => {
  const [vehicleId, setVehicleId] = useState(activeVehicle?.id ?? vehicles[0]?.id ?? '');
  const [litres, setLitres] = useState('3.5');
  const [price, setPrice] = useState(String(defaultPriceInr));
  const [odometerKm, setOdometerKm] = useState(String(activeVehicle?.odometerKm ?? 0));
  const [stationName, setStationName] = useState('');
  const [fullTank, setFullTank] = useState(true);

  const stats = useMemo(() => {
    const targetLogs = fuelLogs
      .filter((l) => !vehicleId || l.vehicleId === vehicleId)
      .sort((a, b) => a.odometerKm - b.odometerKm);
    const totalSpent = targetLogs.reduce((acc, l) => acc + l.totalInr, 0);
    const totalLitres = targetLogs.reduce((acc, l) => acc + l.litres, 0);

    let realMileage: number | null = null;
    let costPerKm: number | null = null;
    if (targetLogs.length >= 2) {
      const dist = targetLogs[targetLogs.length - 1].odometerKm - targetLogs[0].odometerKm;
      const litresSinceFirst = targetLogs.slice(1).reduce((acc, l) => acc + l.litres, 0);
      const spentSinceFirst = targetLogs.slice(1).reduce((acc, l) => acc + l.totalInr, 0);
      if (dist > 0 && litresSinceFirst > 0) {
        realMileage = dist / litresSinceFirst;
        costPerKm = spentSinceFirst / dist;
      }
    }
    return { totalSpent, totalLitres, realMileage, costPerKm };
  }, [fuelLogs, vehicleId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const l = Number(litres);
    const p = Number(price);
    const o = Number(odometerKm);
    if (!Number.isFinite(l) || l <= 0 || !Number.isFinite(p) || p <= 0) return;

    onAddFuelLog({
      vehicleId: vehicleId || vehicles[0]?.id || '',
      date: new Date().toISOString().slice(0, 10),
      litres: l,
      pricePerLitreInr: p,
      totalInr: Number((l * p).toFixed(2)),
      odometerKm: Number.isFinite(o) ? o : 0,
      stationName: stationName.trim() || 'Local Petrol Pump',
      fullTank,
    });
    setStationName('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display">Fuel & Mileage Manager</h1>
        <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
          Track fill-ups in INR, calculate real-world km/L mileage, and monitor cost per kilometer.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rx-panel rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>Total Fuel Spend</div>
          <div className="text-xl font-bold font-mono-telemetry mt-1">{formatINR(stats.totalSpent)}</div>
        </div>
        <div className="rx-panel rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>Total Litres</div>
          <div className="text-xl font-bold font-mono-telemetry mt-1">{stats.totalLitres.toFixed(1)} L</div>
        </div>
        <div className="rx-panel rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>Real Mileage</div>
          <div className="text-xl font-bold font-mono-telemetry mt-1" style={{ color: 'var(--rx-accent)' }}>
            {stats.realMileage !== null ? `${stats.realMileage.toFixed(1)} km/L` : '--'}
          </div>
        </div>
        <div className="rx-panel rounded-2xl p-4">
          <div className="text-xs" style={{ color: 'var(--rx-muted)' }}>Cost / km</div>
          <div className="text-xl font-bold font-mono-telemetry mt-1">
            {stats.costPerKm !== null ? formatINR(stats.costPerKm) : '--'}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="rx-panel rounded-2xl p-4 space-y-3">
        <div className="text-sm font-bold font-display flex items-center gap-2">
          <Fuel className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
          <span>Log Fuel Fill-Up</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          <select
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            step="0.01"
            value={litres}
            onChange={(e) => setLitres(e.target.value)}
            placeholder="Litres"
            className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
            required
          />
          <input
            type="number"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Price ₹/L"
            className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
            required
          />
          <input
            type="number"
            value={odometerKm}
            onChange={(e) => setOdometerKm(e.target.value)}
            placeholder="Odometer km"
            className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
            required
          />
          <input
            type="text"
            value={stationName}
            onChange={(e) => setStationName(e.target.value)}
            placeholder="Petrol Station Name"
            list="fav-fuel-stations"
            className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
          />
          <datalist id="fav-fuel-stations">
            {favStations.map((s) => (
              <option key={s.id} value={s.name} />
            ))}
          </datalist>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={fullTank}
              onChange={(e) => setFullTank(e.target.checked)}
              className="w-4 h-4 accent-cyan-400"
            />
            <span>Full tank fill-up (improves real mileage calculation)</span>
          </label>

          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl text-sm font-bold"
            style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
          >
            Save Entry ({formatINR((Number(litres) || 0) * (Number(price) || 0))})
          </button>
        </div>
      </form>

      <div className="rx-panel rounded-2xl p-4 space-y-2">
        <div className="text-sm font-bold font-display">Fuel Fill-Up Ledger</div>
        {fuelLogs.length === 0 ? (
          <div className="py-8 text-center text-sm" style={{ color: 'var(--rx-muted)' }}>
            No fuel logs recorded yet. Log two or more fill-ups to compute real km/L mileage.
          </div>
        ) : (
          <div className="space-y-2">
            {fuelLogs.map((l) => (
              <div key={l.id} className="rx-surface-2 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm">
                <div>
                  <div className="font-bold">
                    {l.stationName} · {l.litres.toFixed(2)} L @ {formatINR(l.pricePerLitreInr)}/L
                  </div>
                  <div className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                    {l.date} · Odo {l.odometerKm.toLocaleString('en-IN')} km{l.fullTank ? ' · Full Tank' : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold font-mono-telemetry">{formatINR(l.totalInr)}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteFuelLog(l.id)}
                    className="min-h-[36px] min-w-[36px] rounded-lg rx-panel flex items-center justify-center text-red-400"
                    aria-label="Delete fuel log"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const ServiceManagerView: React.FC<{
  vehicles: Vehicle[];
  serviceItems: ServiceItem[];
  onAddServiceItem: (item: Omit<ServiceItem, 'id'>) => void;
  onToggleComplete: (id: string) => void;
  onDeleteServiceItem: (id: string) => void;
}> = ({
  vehicles,
  serviceItems,
  onAddServiceItem,
  onToggleComplete,
  onDeleteServiceItem,
}) => {
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [dueOdo, setDueOdo] = useState('5000');
  const [dueDate, setDueDate] = useState('2027-02-01');
  const [costInr, setCostInr] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddServiceItem({
      vehicleId: vehicleId || vehicles[0]?.id || '',
      title: title.trim(),
      dueOdometerKm: Number(dueOdo) || 0,
      dueDate,
      completed: false,
      costInr: costInr ? Number(costInr) : undefined,
    });
    setTitle('');
    setCostInr('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold font-display">Service & Maintenance Tracker</h1>
        <p className="text-sm" style={{ color: 'var(--rx-muted)' }}>
          Track oil changes, brake pads, tyre pressure, CVT belt checks, and upcoming service intervals.
        </p>
      </div>

      <form onSubmit={handleAdd} className="rx-panel rounded-2xl p-4 space-y-3">
        <div className="text-sm font-bold font-display flex items-center gap-2">
          <Wrench className="w-4 h-4" style={{ color: 'var(--rx-accent)' }} />
          <span>Schedule Maintenance Task</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
          <select
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Service task (e.g. Gear oil & air filter)"
            className="sm:col-span-2 min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
            required
          />
          <input
            type="number"
            value={dueOdo}
            onChange={(e) => setDueOdo(e.target.value)}
            placeholder="Due Odometer km"
            className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="min-h-[44px] rounded-xl px-3 text-sm rx-surface-2"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="number"
            value={costInr}
            onChange={(e) => setCostInr(e.target.value)}
            placeholder="Estimated / actual cost ₹ (optional)"
            className="w-60 min-h-[42px] rounded-xl px-3 text-sm rx-surface-2 font-mono-telemetry"
          />
          <button
            type="submit"
            className="min-h-[44px] px-5 rounded-xl text-sm font-bold"
            style={{ backgroundColor: 'var(--rx-accent)', color: '#050810' }}
          >
            Add Service Task
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {serviceItems.map((item) => {
          const veh = vehicles.find((v) => v.id === item.vehicleId);
          const isOverdue = !item.completed && veh && veh.odometerKm >= item.dueOdometerKm;

          return (
            <div
              key={item.id}
              className="rx-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => onToggleComplete(item.id)}
                  className="min-h-[44px] min-w-[44px] rounded-xl rx-surface-2 flex items-center justify-center shrink-0"
                  aria-label="Toggle completed"
                >
                  {item.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : isOverdue ? (
                    <AlertCircle className="w-5 h-5 text-amber-400" />
                  ) : (
                    <Wrench className="w-5 h-5" style={{ color: 'var(--rx-accent)' }} />
                  )}
                </button>
                <div>
                  <div className={`text-sm font-bold ${item.completed ? 'line-through opacity-60' : ''}`}>
                    {item.title}
                  </div>
                  <div className="text-xs font-mono-telemetry" style={{ color: 'var(--rx-muted)' }}>
                    {veh?.name ?? 'Vehicle'} · Due {item.dueOdometerKm.toLocaleString('en-IN')} km · {item.dueDate}
                    {item.costInr ? ` · ${formatINR(item.costInr)}` : ''}
                    {isOverdue ? ' · DUE NOW' : ''}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteServiceItem(item.id)}
                className="min-h-[40px] min-w-[40px] rounded-xl rx-surface-2 flex items-center justify-center text-red-400"
                aria-label="Delete service item"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
