import { LoadingUi, StrukView } from '@/components';
import {
    buildStrukHtml,
    isPathStorage,
    nomorStruk,
    pathStorageStruk,
    type StrukTransaksi,
} from '@/lib/struk';
import { useAppSelector } from '@/store/hooks';
import { Feather } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { decode } from 'base64-arraybuffer';
import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Linking,
    Platform,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { supabase } from '../../../lib/supabase';

export default function StrukTransaksiScreen() {
    const router = useRouter();
    const { user } = useAppSelector((state) => state.auth);
    const params = useLocalSearchParams<{ id?: string }>();
    const transaksiId = params.id ?? '';

    const strukRef = useRef<any>(null);

    const [loading, setLoading] = useState(true);
    const [transaksi, setTransaksi] = useState<StrukTransaksi | null>(null);
    const [busyAction, setBusyAction] = useState<string | null>(null);
    const [savedPath, setSavedPath] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        const loadTransaksi = async () => {
            try {
                if (!transaksiId) throw new Error('ID transaksi tidak ditemukan.');
                const { data, error } = await supabase
                    .from('transaksi')
                    .select('*, dompet(name, balance)')
                    .eq('id', transaksiId)
                    .single();
                if (error) throw error;
                if (isMounted && data) {
                    setTransaksi({
                        id: String(data.id),
                        type: data.type === 'in' ? 'in' : 'out',
                        amount: Number(data.amount) || 0,
                        method: data.method ?? '',
                        note: data.note ?? '',
                        transaction_at: data.transaction_at,
                        receipt_name: data.receipt_name ?? null,
                        dompet: data.dompet
                            ? {
                                  name: data.dompet.name ?? '-',
                                  balance: Number(data.dompet.balance) || 0,
                              }
                            : null,
                    });
                    if (isPathStorage(data.receipt_name)) {
                        setSavedPath(data.receipt_name);
                    }
                }
            } catch (error: any) {
                if (isMounted) {
                    Alert.alert(
                        'Struk Tidak Ditemukan',
                        error?.message || 'Transaksi tidak dapat dimuat.',
                        [{ text: 'Kembali', onPress: () => router.back() }]
                    );
                }
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        loadTransaksi();
        return () => {
            isMounted = false;
        };
    }, [transaksiId]);

    const saldoDompet = transaksi?.dompet?.balance ?? null;

    /** Tangkap tampilan struk sebagai file PNG. */
    const captureStrukPng = async (): Promise<string> => {
        const uri = await captureRef(strukRef, {
            format: 'png',
            quality: 1,
            result: 'tmpfile',
        });
        return uri;
    };

    const handleBagikanGambar = async () => {
        if (!transaksi) return;
        try {
            setBusyAction('gambar');
            const uri = await captureStrukPng();
            if (Platform.OS === 'web') {
                // expo-sharing tidak bisa membagikan file lokal di web.
                await Linking.openURL(uri);
                return;
            }
            const available = await Sharing.isAvailableAsync();
            if (!available) {
                Alert.alert(
                    'Berbagi Tidak Tersedia',
                    'Perangkat ini tidak mendukung berbagi file. Coba Unduh PDF.'
                );
                return;
            }
            await Sharing.shareAsync(uri, {
                mimeType: 'image/png',
                dialogTitle: 'Bagikan Struk',
            });
        } catch (error: any) {
            Alert.alert(
                'Bagikan Gambar Gagal',
                'Penangkapan gambar struk gagal di perangkat ini (di Expo Go, butuh development build). Silakan pakai Unduh PDF.'
            );
        } finally {
            setBusyAction(null);
        }
    };

    const handleUnduhPdf = async () => {
        if (!transaksi) return;
        try {
            setBusyAction('pdf');
            const html = buildStrukHtml(transaksi, saldoDompet);
            const { uri } = await Print.printToFileAsync({ html });
            if (Platform.OS === 'web') {
                // Di web, printToFileAsync sudah membuka dialog cetak.
                return;
            }
            await Sharing.shareAsync(uri, {
                UTI: '.pdf',
                mimeType: 'application/pdf',
                dialogTitle: 'Bagikan Struk (PDF)',
            });
        } catch (error: any) {
            Alert.alert(
                'Unduh PDF Gagal',
                error?.message || 'PDF struk tidak dapat dibuat.'
            );
        } finally {
            setBusyAction(null);
        }
    };

    const handleSimpanStorage = async () => {
        if (!transaksi || !user?.id) return;
        try {
            setBusyAction('simpan');
            const uri = await captureStrukPng();
            const storagePath = pathStorageStruk(user.id, transaksi.id);

            let arrayBuffer: ArrayBuffer;
            if (Platform.OS === 'web') {
                arrayBuffer = await (await fetch(uri)).arrayBuffer();
            } else {
                const base64 = await FileSystem.readAsStringAsync(uri, {
                    encoding: FileSystem.EncodingType.Base64,
                });
                arrayBuffer = decode(base64);
            }

            const { error: uploadError } = await supabase.storage
                .from('struk')
                .upload(storagePath, arrayBuffer, {
                    contentType: 'image/png',
                    upsert: true,
                });
            if (uploadError) throw uploadError;

            const { error: updateError } = await supabase
                .from('transaksi')
                .update({ receipt_name: storagePath })
                .eq('id', transaksi.id);
            if (updateError) throw updateError;

            setSavedPath(storagePath);
            setTransaksi({ ...transaksi, receipt_name: storagePath });
            Alert.alert(
                'Struk Tersimpan',
                'Gambar struk berhasil disimpan ke Storage (bucket struk) dan tercatat di transaksi ini.'
            );
        } catch (error: any) {
            Alert.alert(
                'Simpan ke Storage Gagal',
                error?.message ||
                    'Pastikan bucket struk sudah dibuat (supabase/struk-bucket.sql) dan Anda sedang login.'
            );
        } finally {
            setBusyAction(null);
        }
    };

    const handleLihatFileTersimpan = async () => {
        if (!savedPath) return;
        try {
            setBusyAction('lihat');
            const { data, error } = await supabase.storage
                .from('struk')
                .createSignedUrl(savedPath, 3600);
            if (error || !data?.signedUrl) throw error ?? new Error('URL tidak tersedia.');
            await Linking.openURL(data.signedUrl);
        } catch (error: any) {
            Alert.alert(
                'File Tidak Dapat Dibuka',
                error?.message || 'Tautan file struk tidak tersedia.'
            );
        } finally {
            setBusyAction(null);
        }
    };

    if (loading) {
        return (
            <View className="flex-1 bg-[#F5F6FA] items-center justify-center">
                <ActivityIndicator size="large" color="#3828D0" />
                <Text className="text-[13px] text-[#6B7280] mt-3">Memuat struk...</Text>
            </View>
        );
    }

    if (!transaksi) {
        return (
            <View className="flex-1 bg-[#F5F6FA] items-center justify-center px-6">
                <Text className="text-[15px] font-bold text-[#111827] text-center">
                    Struk tidak ditemukan
                </Text>
                <TouchableOpacity
                    onPress={() => router.back()}
                    className="mt-4 bg-[#3828D0] rounded-full px-6 py-3"
                >
                    <Text className="text-[14px] font-bold text-white">Kembali</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View className="flex-1 bg-[#F5F6FA]">
            <LoadingUi visible={busyAction !== null} />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24 }}
            >
                {/* Struk (area yang ditangkap sebagai gambar) */}
                <View
                    ref={strukRef}
                    collapsable={false}
                    className="bg-white rounded-[24px]"
                    style={{
                        shadowColor: '#0F172A',
                        shadowOffset: { width: 0, height: 3 },
                        shadowOpacity: 0.06,
                        shadowRadius: 10,
                        elevation: 2,
                    }}
                >
                    <StrukView transaksi={transaksi} saldoDompet={saldoDompet} />
                </View>

                {/* Status penyimpanan */}
                {savedPath ? (
                    <View className="mt-4 bg-[#DCFCE7] rounded-2xl px-4 py-3 flex-row items-center justify-between gap-3">
                        <View className="flex-1">
                            <Text className="text-[13px] font-bold text-[#15803D]">
                                Struk tersimpan di Storage
                            </Text>
                            <Text className="text-[11.5px] text-[#166534] mt-0.5" numberOfLines={1}>
                                {savedPath}
                            </Text>
                        </View>
                        <TouchableOpacity onPress={handleLihatFileTersimpan}>
                            <Text className="text-[13px] font-bold text-[#15803D]">
                                Lihat File
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <Text className="mt-4 text-[12px] leading-[18px] text-center text-[#6B7280]">
                        Struk ini dibuat dari data transaksi No.{' '}
                        {nomorStruk(transaksi.id, transaksi.transaction_at)}. Simpan ke Storage
                        agar struk bisa dibuka lagi dari perangkat mana pun.
                    </Text>
                )}

                {/* Aksi struk */}
                <View className="mt-5 gap-3">
                    <TouchableOpacity
                        onPress={handleBagikanGambar}
                        disabled={busyAction !== null}
                        activeOpacity={0.85}
                        className="bg-[#3828D0] rounded-full py-4 flex-row items-center justify-center gap-2"
                    >
                        <Feather name="share-2" size={18} color="#FFFFFF" />
                        <Text className="text-[15px] font-bold text-white">
                            {busyAction === 'gambar' ? 'Menyiapkan gambar...' : 'Bagikan Gambar'}
                        </Text>
                    </TouchableOpacity>

                    <View className="flex-row gap-3">
                        <TouchableOpacity
                            onPress={handleUnduhPdf}
                            disabled={busyAction !== null}
                            activeOpacity={0.85}
                            className="flex-1 bg-white border border-[#E2E6F0] rounded-full py-3.5 flex-row items-center justify-center gap-2"
                        >
                            <Feather name="file-text" size={17} color="#3828D0" />
                            <Text className="text-[14px] font-bold text-[#111827]">
                                {busyAction === 'pdf' ? 'Membuat PDF...' : 'Unduh PDF'}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={handleSimpanStorage}
                            disabled={busyAction !== null}
                            activeOpacity={0.85}
                            className="flex-1 bg-white border border-[#E2E6F0] rounded-full py-3.5 flex-row items-center justify-center gap-2"
                        >
                            <Feather name="upload-cloud" size={17} color="#3828D0" />
                            <Text className="text-[14px] font-bold text-[#111827]">
                                {busyAction === 'simpan'
                                    ? 'Menyimpan...'
                                    : savedPath
                                      ? 'Simpan Ulang'
                                      : 'Simpan ke Storage'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    <Text className="text-[11px] leading-[16px] text-center text-[#9CA3AF]">
                        Gambar dibagikan sebagai PNG. PDF dibuat dari tampilan yang sama. File
                        Storage bersifat privat — hanya pemilik transaksi yang bisa membukanya.
                    </Text>
                </View>
            </ScrollView>
        </View>
    );
}
