import { Text, View } from 'react-native';
import {
    formatRupiah,
    formatTanggalStruk,
    nomorStruk,
    type StrukTransaksi,
} from '../lib/struk';

interface StrukViewProps {
    transaksi: StrukTransaksi;
    /** Saldo dompet saat ini (bukan saldo saat transaksi terjadi). */
    saldoDompet: number | null;
}

function StrukRow({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
    return (
        <View className="flex-row justify-between items-start gap-3 py-1">
            <Text className="text-[12.5px] text-[#6B7280]">{label}</Text>
            <Text
                className={`text-[12.5px] text-right flex-1 ${
                    bold ? 'font-bold text-[#111827]' : 'font-semibold text-[#111827]'
                }`}
            >
                {value}
            </Text>
        </View>
    );
}

function DashedLine() {
    return <View className="border-t border-dashed border-slate-300 my-3" />;
}

/**
 * Tampilan struk ala printer thermal: kartu putih, font monospace untuk
 * nomor dan nominal, garis putus-putus antar bagian.
 * Layar struk menangkap komponen ini sebagai gambar (react-native-view-shot).
 */
export default function StrukView({ transaksi, saldoDompet }: StrukViewProps) {
    const isCashIn = transaksi.type === 'in';
    const nomor = nomorStruk(transaksi.id, transaksi.transaction_at);

    return (
        <View className="bg-white rounded-[24px] px-5 py-6">
            {/* Header brand */}
            <View className="items-center">
                <Text className="text-[22px] font-extrabold tracking-[2px] text-[#111827]">
                    PAYNEX
                </Text>
                <Text className="text-[10px] tracking-[4px] text-[#6B7280] mt-0.5">
                    E-WALLET
                </Text>
                <Text className="text-[13px] font-bold tracking-[1px] text-[#111827] mt-3">
                    BUKTI TRANSAKSI
                </Text>
            </View>

            <DashedLine />

            <StrukRow label="No. Struk" value={nomor} bold />
            <StrukRow label="Tanggal" value={formatTanggalStruk(transaksi.transaction_at)} />
            <StrukRow
                label="Jenis"
                value={isCashIn ? 'Cash In (Masuk)' : 'Cash Out (Keluar)'}
            />
            <StrukRow label="Dompet" value={transaksi.dompet?.name ?? '-'} />
            <StrukRow label="Metode" value={transaksi.method || '-'} />
            <StrukRow label="Catatan" value={transaksi.note || '-'} />

            <DashedLine />

            {/* Nominal */}
            <View className="items-center py-1">
                <View
                    className={`px-3 py-1 rounded-full ${
                        isCashIn ? 'bg-[#DCFCE7]' : 'bg-[#FDE8E8]'
                    }`}
                >
                    <Text
                        className={`text-[11px] font-bold ${
                            isCashIn ? 'text-[#15803D]' : 'text-[#C81E1E]'
                        }`}
                    >
                        {isCashIn ? 'PEMASUKAN' : 'PENGELUARAN'}
                    </Text>
                </View>
                <Text
                    className={`text-[28px] font-extrabold mt-2 ${
                        isCashIn ? 'text-[#15803D]' : 'text-[#C81E1E]'
                    }`}
                    style={{ fontFamily: 'monospace' }}
                >
                    {isCashIn ? '+' : '-'}
                    {formatRupiah(transaksi.amount)}
                </Text>
            </View>

            <DashedLine />

            <StrukRow label="Status" value="Berhasil" bold />
            <StrukRow
                label="Saldo Dompet Saat Ini"
                value={saldoDompet === null ? '-' : formatRupiah(saldoDompet)}
                bold
            />

            {transaksi.receipt_name && !transaksi.receipt_name.includes('/') && (
                <StrukRow label="Lampiran Struk" value={transaksi.receipt_name} />
            )}

            <DashedLine />

            <Text className="text-[11px] text-center leading-[17px] text-[#6B7280]">
                Terima kasih telah bertransaksi di PAYNEX.{'\n'}Struk ini adalah bukti sah
                transaksi Anda.
            </Text>
        </View>
    );
}
