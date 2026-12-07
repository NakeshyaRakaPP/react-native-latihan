import { LoadingUi, TransactionList } from '@/components';
import { formatRupiah, formatTanggalList } from '@/lib/struk';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { supabase } from '../../../lib/supabase';

type FilterJenis = 'semua' | 'in' | 'out';

interface RiwayatItem {
    id: string;
    type: 'in' | 'out';
    amount: number;
    method: string;
    note: string;
    transaction_at: string;
    dompetName: string;
}

const FILTERS: { id: FilterJenis; label: string }[] = [
    { id: 'semua', label: 'Semua' },
    { id: 'in', label: 'Masuk' },
    { id: 'out', label: 'Keluar' },
];

export default function RiwayatTransaksiScreen() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<RiwayatItem[]>([]);
    const [filter, setFilter] = useState<FilterJenis>('semua');
    const [query, setQuery] = useState('');

    const onLoadData = useCallback(async () => {
        try {
            setLoading(true);
            const { data: rows, error } = await supabase
                .from('transaksi')
                .select('*, dompet(name)')
                .order('transaction_at', { ascending: false })
                .limit(100);
            if (error) throw error;
            setData(
                (rows ?? []).map((item: any) => ({
                    id: String(item.id),
                    type: item.type === 'in' ? 'in' : 'out',
                    amount: Number(item.amount) || 0,
                    method: item.method ?? '',
                    note: item.note ?? '',
                    transaction_at: item.transaction_at,
                    dompetName: item.dompet?.name ?? '',
                }))
            );
        } catch (error: any) {
            console.log('Error saat load riwayat:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        onLoadData();
    }, [onLoadData]);

    useFocusEffect(
        useCallback(() => {
            onLoadData();
        }, [onLoadData])
    );

    const totalMasuk = useMemo(
        () => data.filter((d) => d.type === 'in').reduce((acc, d) => acc + d.amount, 0),
        [data]
    );
    const totalKeluar = useMemo(
        () => data.filter((d) => d.type === 'out').reduce((acc, d) => acc + d.amount, 0),
        [data]
    );

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return data.filter((item) => {
            if (filter !== 'semua' && item.type !== filter) return false;
            if (!q) return true;
            const haystack = `${item.note} ${item.method} ${item.dompetName}`.toLowerCase();
            return haystack.includes(q);
        });
    }, [data, filter, query]);

    return (
        <View className="flex-1 bg-[#F5F6FA]">
            <LoadingUi visible={loading && data.length === 0} />

            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={loading} onRefresh={onLoadData} />
                }
                contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 24 }}
            >
                {/* Ringkasan total */}
                <View className="flex-row gap-3">
                    <View className="flex-1 bg-white rounded-[20px] p-4">
                        <View className="flex-row items-center gap-1.5">
                            <Feather name="arrow-down-left" size={15} color="#15803D" />
                            <Text className="text-[12px] font-semibold text-[#4B5563]">
                                Total Masuk
                            </Text>
                        </View>
                        <Text className="text-[17px] font-extrabold text-[#15803D] mt-1.5">
                            {formatRupiah(totalMasuk)}
                        </Text>
                    </View>
                    <View className="flex-1 bg-white rounded-[20px] p-4">
                        <View className="flex-row items-center gap-1.5">
                            <Feather name="arrow-up-right" size={15} color="#C81E1E" />
                            <Text className="text-[12px] font-semibold text-[#4B5563]">
                                Total Keluar
                            </Text>
                        </View>
                        <Text className="text-[17px] font-extrabold text-[#C81E1E] mt-1.5">
                            {formatRupiah(totalKeluar)}
                        </Text>
                    </View>
                </View>

                {/* Pencarian */}
                <View className="mt-4 bg-white rounded-[16px] px-3.5 py-3 flex-row items-center gap-2.5">
                    <Feather name="search" size={18} color="#6B7280" />
                    <TextInput
                        value={query}
                        onChangeText={setQuery}
                        placeholder="Cari catatan, metode, atau dompet"
                        placeholderTextColor="#94A3B8"
                        returnKeyType="search"
                        className="flex-1 text-[14px] text-[#111827] p-0"
                        accessibilityLabel="Cari transaksi"
                    />
                    {query.length > 0 && (
                        <TouchableOpacity onPress={() => setQuery('')}>
                            <Feather name="x-circle" size={17} color="#94A3B8" />
                        </TouchableOpacity>
                    )}
                </View>

                {/* Filter jenis */}
                <View className="mt-4 flex-row gap-2">
                    {FILTERS.map((item) => {
                        const active = filter === item.id;
                        const count =
                            item.id === 'semua'
                                ? data.length
                                : data.filter((d) => d.type === item.id).length;
                        return (
                            <TouchableOpacity
                                key={item.id}
                                onPress={() => setFilter(item.id)}
                                className={`px-4 py-2.5 rounded-full ${
                                    active ? 'bg-[#3828D0]' : 'bg-white border border-[#E2E6F0]'
                                }`}
                            >
                                <Text
                                    className={`text-[13px] font-bold ${
                                        active ? 'text-white' : 'text-[#111827]'
                                    }`}
                                >
                                    {item.label} ({count})
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* Daftar transaksi */}
                <View className="mt-4 gap-3">
                    {filtered.length === 0 ? (
                        <View className="items-center py-10">
                            <Feather name="inbox" size={36} color="#9CA3AF" />
                            <Text className="text-[13px] text-[#6B7280] mt-3 text-center">
                                {data.length === 0
                                    ? 'Belum ada transaksi'
                                    : 'Tidak ada transaksi yang cocok'}
                            </Text>
                        </View>
                    ) : (
                        filtered.map((item) => (
                            <TransactionList
                                key={item.id}
                                title={item.note || item.method || 'Transaksi'}
                                walletName={item.dompetName}
                                date={formatTanggalList(item.transaction_at)}
                                amount={item.amount}
                                type={item.type}
                                status="Berhasil"
                                onPress={() =>
                                    router.push({
                                        pathname: '/transaksi/struk',
                                        params: { id: item.id },
                                    })
                                }
                            />
                        ))
                    )}
                </View>

                <Text className="text-[11px] text-center text-[#9CA3AF] mt-5">
                    Ketuk transaksi untuk melihat dan membagikan struknya.
                </Text>
            </ScrollView>
        </View>
    );
}
